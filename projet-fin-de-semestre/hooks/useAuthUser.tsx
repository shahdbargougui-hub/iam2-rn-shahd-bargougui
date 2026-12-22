import { User } from 'firebase/auth';
import { createContext, PropsWithChildren, useContext, useEffect, useState } from 'react';
import { watchAuth } from '../services/auth';

type AuthState = {
  user: User | null;
  ready: boolean;
};

const AuthContext = createContext<AuthState>({ user: null, ready: false });

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AuthState>({ user: null, ready: false });

  useEffect(() => {
    return watchAuth((user) => setState({ user, ready: true }));
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuthUser() {
  return useContext(AuthContext);
}
