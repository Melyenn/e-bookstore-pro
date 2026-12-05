export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative z-10 border-t border-light-outline-variant bg-light-surface-container-low">
      <div className="max-w-wide mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-xs">
        <p className="font-body text-body-md text-light-on-surface-variant">Demo store – no real payments are taken.</p>
        <p className="font-body text-body-md text-light-on-surface-variant">© {year} Mely. All rights reserved.</p>
      </div>
    </footer>
  );
}
