/*
 * The app's backdrop behind every page, and a solid layer per theme that
 * fades in over it (see `theme-layer`).
 */
export function Backdrop() {
    return (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
            <div className="backdrop-glow absolute inset-0">
                <div className="grain absolute inset-0 opacity-60" />
            </div>
            <div className="theme-layer absolute inset-0 bg-white/40" data-for="mist" />
            <div className="theme-layer absolute inset-0 bg-night" data-for="night" />
            <div className="theme-layer absolute inset-0 bg-accent" data-for="accent" />
        </div>
    )
}
