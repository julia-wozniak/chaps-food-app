import { createFileRoute, redirect } from "@tanstack/react-router";

/** The catalogue is part of Przepisy now. Old links and bookmarks still work. */
export const Route = createFileRoute("/odkrywaj")({
  beforeLoad: () => {
    throw redirect({ to: "/posilki", replace: true });
  },
});
