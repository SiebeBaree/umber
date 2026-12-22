import { Link } from '@tanstack/react-router'

const picture = {
    profile: new URL('./pictures/profile.webp', import.meta.url).href,
    app: new URL('./pictures/app.webp', import.meta.url).href,
    website: new URL('./pictures/website.webp', import.meta.url).href,
    product: new URL('./pictures/product.webp', import.meta.url).href,
}

const TEMPLATES = [
    { to: '/templates/profile', name: 'Your profile', src: picture.profile },
    { to: '/templates/app', name: 'Your app', src: picture.app },
    { to: '/templates/website', name: 'Your website', src: picture.website },
    { to: '/templates/product', name: 'Your product', src: picture.product },
] as const

/** Where Templates starts: one picture for each thing a set can be made for. */
export function TemplatesHome() {
    return (
        <div className="mx-auto flex w-full max-w-[63rem] flex-1 flex-col justify-center gap-10 px-6 pt-6 pb-16">
            <h1 className="text-center text-4xl font-semibold tracking-tight text-balance">
                What do you need pictures for?
            </h1>

            <ul className="mx-auto grid w-full max-w-md grid-cols-2 gap-5 min-[52rem]:max-w-none min-[52rem]:grid-cols-4">
                {TEMPLATES.map(({ name, src, to }) => (
                    <li key={to}>
                        <Link
                            className="group flex flex-col gap-3 rounded-3xl text-center text-[15px] font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
                            to={to}
                        >
                            <span className="overflow-hidden rounded-3xl">
                                <img
                                    alt=""
                                    className="aspect-4/5 w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                                    draggable={false}
                                    src={src}
                                />
                            </span>
                            {name}
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    )
}
