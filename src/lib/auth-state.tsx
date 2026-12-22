import { createContext, useContext } from "react";

export const AuthStateContext = createContext<{ userId: string | null; ready: boolean }>({ userId: null, ready: false });
export const useAuthState = () => useContext(AuthStateContext);