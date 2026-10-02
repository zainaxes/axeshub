export default function BuilderLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="builder-fullscreen-wrapper w-screen h-screen overflow-hidden bg-zinc-950 text-zinc-100">
      {children}
    </div>
  );
}
