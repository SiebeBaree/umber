import { Check, Folder, FolderMinus } from 'lucide-react'

import { PopoverRow } from '../../components/ui/popover'
import { FolderName } from './folder-name'
import { useFiling, useFolders } from './folders'
import type { Creation } from './records'

/** The folders these creations can go in, for inside a popover. */
export function FolderList({
    creations,
    onFiled,
}: {
    readonly creations: readonly Creation[]
    readonly onFiled: () => void
}) {
    const { make, names } = useFolders()
    const fileUnder = useFiling()
    const file = (folder?: string) => {
        void fileUnder(
            creations.map(({ id }) => id),
            folder,
        )
        onFiled()
    }

    return (
        <>
            {names.map((name) => (
                <PopoverRow key={name} onClick={() => file(name)}>
                    <Folder aria-hidden className="text-soft" size={17} />
                    <span className="max-w-64 truncate">{name}</span>
                    {creations.every(({ folder }) => folder === name) ? (
                        <Check aria-hidden className="ms-auto text-accent" size={16} />
                    ) : null}
                </PopoverRow>
            ))}
            {creations.some(({ folder }) => folder !== undefined) ? (
                <PopoverRow onClick={() => file()}>
                    <FolderMinus aria-hidden className="text-soft" size={17} />
                    {creations.length === 1 ? 'Take it out' : 'Take them out'}
                </PopoverRow>
            ) : null}
            <div className={names.length === 0 ? undefined : 'pt-1'}>
                <FolderName onName={(name) => file(make(name))} />
            </div>
        </>
    )
}
