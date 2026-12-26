import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Runs the real migrations in an in-memory Postgres with a minimal copy of Supabase's schemas.
const dir = fileURLToPath(new URL("../../drizzle/migrations/", import.meta.url));
const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
const STABLE_IDS = "0008_recipes_with_stable_ids.sql";
const ANNA = "00000000-0000-4000-8000-00000000000a";
const BEN = "00000000-0000-4000-8000-00000000000b";
const GONE = "00000000-0000-4000-8000-0000000000ff";

const db = new PGlite();
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const sql = async (query: string, params: unknown[] = []) => (await db.query<Row>(query, params)).rows;
const as = async (user: string, query: string, params: unknown[] = [], role = "authenticated") => {
  await db.exec(`set app.uid = '${user}'; set role ${role}`);
  try {
    return await sql(query, params);
  } finally {
    await db.exec("reset role");
  }
};
const recipe = (name: string, id?: string) => ({ ...(id && { id }), name, ingredients: [], steps: [], pages: [1], notes: "" });
const newImport = async (user: string, hash: string) =>
  (await as(user, "insert into recipe_pdf_imports(owner_id,file_name,file_hash,page_count) values($1,'plan.pdf',$2,1) returning id", [user, hash]))[0].id as string;
const write = (user: string, id: string, status: string, recipes: unknown[]) =>
  as(user, "update recipe_pdf_imports set result=$1, status=$2 where id=$3", [JSON.stringify({ recipes, warnings: [] }), status, id]);
const saved = async (id: string) =>
  (await sql("select id, content->>'name' as name from recipes where import_id=$1 order by position", [id])).map((r) => [r.name, r.id]);
const previousRelease = async (id: string) =>
  (await sql("select id, recipe->>'name' as name from imported_recipes where import_id=$1 order by recipe_index", [id])).map((r) => [r.name, r.id]);

let plan: string;
let before: Row[];
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create schema storage;
    create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n,'/'))[1:array_length(string_to_array(n,'/'),1)-1] $$;
    grant usage on schema auth, storage, public to anon, authenticated, service_role;
    grant all on storage.objects to authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  for (const file of files.filter((name) => name < STABLE_IDS)) await db.exec(readFileSync(dir + file, "utf8"));
  await sql("insert into auth.users(id) values ($1),($2)", [ANNA, BEN]);
  plan = await newImport(ANNA, "plan");
  await write(ANNA, plan, "review", [recipe("a"), recipe("b"), recipe("c")]);
  await write(ANNA, plan, "saved", [recipe("a"), recipe("b"), recipe("c")]);
  await sql("insert into recipe_pdf_imports(owner_id,file_name,file_hash,page_count) values($1,'x','x',1)", [GONE]);
  await sql("update recipe_pdf_imports set status='saved', result=$1 where owner_id=$2", [JSON.stringify({ recipes: [recipe("x")], warnings: [] }), GONE]);
  before = await sql("select id, recipe_index, recipe from imported_recipes order by id");
  for (const file of files.filter((name) => name >= STABLE_IDS)) await db.exec(`begin; ${readFileSync(dir + file, "utf8")}; commit`);
}, 60_000);

describe("recipes keep their id", () => {
  it("copies existing recipes with the ids meal plans use and leaves the old table unchanged", async () => {
    expect(await sql("select id, recipe_index, recipe from imported_recipes order by id")).toEqual(before);
    const copied = await sql("select id, content from recipes order by id");
    expect(copied).toEqual(before.filter((r) => r.recipe.name !== "x").map((r) => ({ id: r.id, content: r.recipe })));
  });
  it("survives edits and removals from the previous app version, which sends no ids", async () => {
    const [a, b, c] = (await saved(plan)).map((r) => r[1]);
    await write(ANNA, plan, "saved", [recipe("a"), recipe("b2"), recipe("c")]);
    expect(await saved(plan)).toEqual([["a", a], ["b2", b], ["c", c]]);
    await write(ANNA, plan, "saved", [recipe("b2"), recipe("c")]);
    expect(await saved(plan)).toEqual([["b2", b], ["c", c]]);
    expect(await previousRelease(plan)).toEqual(await saved(plan));
  });
  it("survives renaming and reordering", async () => {
    const [b, c] = (await saved(plan)).map((r) => r[1]);
    await write(ANNA, plan, "saved", [recipe("c9", c), recipe("b2", b)]);
    expect(await saved(plan)).toEqual([["c9", c], ["b2", b]]);
    expect(await previousRelease(plan)).toEqual(await saved(plan));
  });
  it("keeps what the AI first read", async () => {
    const id = await newImport(ANNA, "original");
    await write(ANNA, id, "review", [recipe("first")]);
    const original = (await sql("select original_result as r from recipe_pdf_imports where id=$1", [id]))[0].r;
    await write(ANNA, id, "saved", [{ ...original.recipes[0], name: "edited" }]);
    await as(ANNA, "update recipe_pdf_imports set original_result=null where id=$1", [id]);
    expect((await sql("select original_result as r from recipe_pdf_imports where id=$1", [id]))[0].r).toEqual(original);
    expect(original.recipes[0].name).toBe("first");
    expect(await saved(id)).toEqual([["edited", original.recipes[0].id]]);
  });
});

describe("accounts are separate", () => {
  it("hides and protects other people's recipes", async () => {
    expect(await as(BEN, "select * from recipes")).toEqual([]);
    expect(await as(BEN, "update recipes set position=9 returning id")).toEqual([]);
    expect(await as(BEN, "delete from recipes returning id")).toEqual([]);
    await expect(as(BEN, "insert into recipes(owner_id,source,content) values($1,'manual','{}')", [ANNA])).rejects.toThrow(/row-level/);
    await expect(as(BEN, "insert into recipes(owner_id,source,import_id,content) values($1,'dietitian',$2,'{}')", [BEN, plan])).rejects.toThrow(/row-level/);
    await expect(as("", "select * from recipes", [], "anon")).rejects.toThrow(/permission denied/);
  });
  it("does not let an import take over a recipe id from another one", async () => {
    const taken = (await saved(plan))[0][1];
    const bens = await newImport(BEN, "steal");
    await expect(write(BEN, bens, "saved", [recipe("steal", taken)])).rejects.toThrow();
    const annas = await newImport(ANNA, "steal");
    await expect(write(ANNA, annas, "saved", [recipe("steal", taken)])).rejects.toThrow(/another import/);
    expect((await saved(plan))[0][0]).toBe("c9");
  });
});

describe("daily AI limits", () => {
  it("allows three imports a day per person and cannot be reset by hand", async () => {
    const claims = [];
    for (let i = 0; i < 4; i++) claims.push((await as(BEN, "select claim_ai_usage('import') as r"))[0].r);
    expect(claims).toEqual(["ok", "ok", "ok", "user_limit"]);
    await expect(as(BEN, "delete from ai_usage_events")).rejects.toThrow(/permission denied/);
  });
  it("allows 40 photos a day per person and 60 for everyone together", async () => {
    const claim = async (user: string, times: number) =>
      (await as(user, `select claim_ai_usage('photo') as r from generate_series(1,${times})`)).map((row) => row.r);
    const count = (answers: string[], answer: string) => answers.filter((a) => a === answer).length;
    const ben = await claim(BEN, 41);
    expect([count(ben, "ok"), count(ben, "user_limit")]).toEqual([40, 1]);
    const anna = await claim(ANNA, 21);
    expect([count(anna, "ok"), count(anna, "global_limit")]).toEqual([20, 1]);
  });
});

describe("photos being made", () => {
  it("allows one unfinished photo per recipe, so nobody pays twice", async () => {
    const add = () => as(ANNA, "insert into recipe_photo_jobs(owner_id,import_id,recipe_hash,request_id,provider_request_id) values($1,$2,'h',gen_random_uuid(),'order') returning id", [ANNA, plan]);
    const [job] = await add();
    await expect(add()).rejects.toThrow(/photo_unresolved_job/);
    expect(await as(BEN, "update recipe_photo_jobs set accepted=true where id=$1 returning id", [job!.id])).toEqual([]);
    await as(ANNA, "update recipe_photo_jobs set status='ready' where id=$1", [job!.id]);
    await add();
  });
});

describe("stored PDFs", () => {
  it("are private and reachable only in the person's own folder", async () => {
    expect(await sql("select public, file_size_limit, allowed_mime_types from storage.buckets where id='meal-plan-pdfs'"))
      .toEqual([{ public: false, file_size_limit: 20971520, allowed_mime_types: ["application/pdf"] }]);
    const add = (user: string, folder: string) => as(user, "insert into storage.objects(bucket_id,name) values('meal-plan-pdfs',$1)", [`${folder}/plan.pdf`]);
    await add(BEN, BEN);
    await expect(add(BEN, ANNA)).rejects.toThrow(/row-level/);
    expect(await as(ANNA, "select name from storage.objects where bucket_id='meal-plan-pdfs'")).toEqual([]);
    expect(await as(BEN, "update storage.objects set name='x' where bucket_id='meal-plan-pdfs' returning name")).toEqual([]);
    await as(ANNA, "delete from storage.objects where bucket_id='meal-plan-pdfs'");
    await expect(as(BEN, "select delete_account()")).rejects.toThrow(/files must be deleted/);
    expect(await as(BEN, "delete from storage.objects where bucket_id='meal-plan-pdfs' returning name")).toHaveLength(1);
  });
  it("keep a running read visible only to its owner", async () => {
    await as(ANNA, "update recipe_pdf_imports set read_started_at=now(), provider_batch_id='b', parts='[]' where id=$1", [plan]);
    expect(await as(BEN, "select provider_batch_id from recipe_pdf_imports where id=$1", [plan])).toEqual([]);
    expect(await as(BEN, "update recipe_pdf_imports set provider_batch_id=null where id=$1 returning id", [plan])).toEqual([]);
  });
});

describe("deleting data", () => {
  it("removes an import with its recipes", async () => {
    await as(ANNA, "delete from recipe_pdf_imports where id=$1", [plan]);
    expect(await saved(plan)).toEqual([]);
    expect(await previousRelease(plan)).toEqual([]);
  });
  it("removes only the caller's account, and only after their photos", async () => {
    await as(ANNA, "insert into daily_journals(owner_id,day) values($1,'2026-01-01')", [ANNA]);
    await as(ANNA, "insert into storage.objects(bucket_id,name) values('recipe-photos',$1)", [`${ANNA}/import/photo.jpg`]);
    await as(BEN, "delete from storage.objects");
    await expect(as(ANNA, "select delete_account()")).rejects.toThrow(/files must be deleted/);
    await expect(as("", "select delete_account()", [], "anon")).rejects.toThrow(/permission denied/);
    await as(ANNA, "delete from storage.objects");
    await as(ANNA, "select delete_account()");
    for (const table of ["recipes", "imported_recipes", "recipe_pdf_imports", "daily_journals"])
      expect(await sql(`select 1 from ${table} where owner_id=$1`, [ANNA]), table).toEqual([]);
    expect(await sql("select id from auth.users")).toEqual([{ id: BEN }]);
  });
});
