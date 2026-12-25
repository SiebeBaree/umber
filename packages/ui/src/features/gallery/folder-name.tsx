import { PASSING_MS, useNotifications } from '../notifications/notifications-context'
import { useFolders } from './folders'

interface FolderNameProps {
    readonly onName: (name: string) => void
}

/** Where a new folder gets its name. */
export function FolderName({ onName }: FolderNameProps) {
    const { isTaken } = useFolders()
    const { notify } = useNotifications()

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault()
                const name = `${new FormData(event.currentTarget).get('name') ?? ''}`.trim()

                if (isTaken(name)) {
                    notify({ title: `The gallery has a tab called ${name}`, lifetime: PASSING_MS })
                } else if (name !== '') {
                    onName(name)
                }
            }}
        >
            <input
                aria-label="Name of the folder"
                autoComplete="off"
                className="h-9.5 w-full min-w-60 rounded-control bg-fill px-3"
                maxLength={40}
                name="name"
                placeholder="Name of the folder"
                spellCheck={false}
            />
        </form>
    )
}
