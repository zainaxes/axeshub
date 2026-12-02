let warnedOnce = false;

function warnMock() {
  if (!warnedOnce) {
    warnedOnce = true;
    console.warn("[AI Studio] Supabase env vars not configured — using in-memory mock client");
  }
}

function createQueryBuilder(isSingle = false, isWrite = false): any {
  const result = isWrite
    ? { data: null, error: { message: "Supabase not configured" }, count: 0 }
    : { data: isSingle ? null : [], error: null, count: 0 };

  const handler: ProxyHandler<Record<string, unknown>> = {
    get(_target, prop) {
      if (prop === "then") {
        return (onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
          Promise.resolve(result).then(onFulfilled, onRejected);
      }
      if (prop === "catch") {
        return (onRejected?: (e: unknown) => unknown) => Promise.resolve(result).catch(onRejected);
      }
      if (prop === "finally") {
        return (onFinally?: () => void) => Promise.resolve(result).finally(onFinally);
      }
      if (prop === "single" || prop === "maybeSingle") {
        return () => createQueryBuilder(true, isWrite);
      }
      if (prop === "insert" || prop === "upsert" || prop === "update" || prop === "delete") {
        return () => createQueryBuilder(isSingle, true);
      }
      return () => createQueryBuilder(isSingle, isWrite);
    },
  };

  return new Proxy({}, handler);
}

export function createMockSupabaseClient(): any {
  warnMock();

  const noOpChannel = {
    on() {
      return noOpChannel;
    },
    subscribe() {
      return noOpChannel;
    },
    unsubscribe() {
      return Promise.resolve("ok");
    },
  };

  return {
    from() {
      return createQueryBuilder(false, false);
    },
    rpc: async () => ({ data: null, error: null }),
    channel() {
      return noOpChannel;
    },
    removeChannel() {
      return Promise.resolve("ok");
    },
    storage: {
      from() {
        return {
          upload: async () => ({ data: null, error: { message: "Supabase storage not configured" } }),
          getPublicUrl: (path: string) => ({ data: { publicUrl: path || "" } }),
          remove: async () => ({ data: null, error: null }),
          createSignedUrl: async (path: string) => ({ data: { signedUrl: path || "" }, error: null }),
        };
      },
    },
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
      getSession: async () => ({ data: { session: null }, error: null }),
      signInWithPassword: async () => ({
        data: { user: null, session: null },
        error: { message: "Supabase environment variables are not configured." },
      }),
      signUp: async () => ({
        data: { user: null, session: null },
        error: { message: "Supabase environment variables are not configured." },
      }),
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({
        data: {},
        error: { message: "Supabase environment variables are not configured." },
      }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
      signInWithOAuth: async () => ({
        data: { provider: null, url: null },
        error: { message: "Supabase environment variables are not configured." },
      }),
      admin: {
        createUser: async () => ({
          data: { user: null },
          error: { message: "Supabase environment variables are not configured." },
        }),
        listUsers: async () => ({ data: { users: [] }, error: null }),
        getUserById: async () => ({ data: { user: null }, error: null }),
        deleteUser: async () => ({ data: { user: null }, error: null }),
      },
    },
  };
}
