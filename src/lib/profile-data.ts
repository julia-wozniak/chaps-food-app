import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const profileQuery = (userId: string) => queryOptions({
  queryKey: ["profile", userId],
  queryFn: async () => {
    const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).single();
    if (error || !data) throw new Error("Nie udało się wczytać profilu.");
    return data;
  },
  staleTime: 60_000,
});