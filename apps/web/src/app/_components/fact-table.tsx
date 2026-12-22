import type { ReactNode } from 'react'

export interface FactRow {
    readonly id: string
    readonly name: ReactNode
    /** One per column. Null leaves the cell empty. */
    readonly facts: readonly (string | null)[]
}

/**
 * A table of a few facts per row. A phone has no room for the columns, so each
 * fact goes under the row's name there, behind its column's label.
 */
export function FactTable({
    name,
    columns,
    rows,
}: {
    /** The label over the row names. */
    name: string
    columns: readonly string[]
    rows: readonly FactRow[]
}) {
    return (
        <table className="w-full text-left text-[15px] tabular-nums max-md:block sm:text-base">
            <thead className="text-[13px] text-dim max-md:hidden">
                <tr>
                    {[name, ...columns].map((label) => (
                        <th className="pr-4 pb-2 font-medium" key={label} scope="col">
                            {label}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody className="max-md:block">
                {rows.map((row) => (
                    <tr
                        className="border-t border-hair align-baseline max-md:flex max-md:flex-wrap max-md:gap-x-5 max-md:py-3"
                        key={row.id}
                    >
                        <th
                            className="font-medium max-md:w-full md:py-2.5 md:pr-4 md:whitespace-nowrap"
                            scope="row"
                        >
                            {row.name}
                        </th>
                        {columns.map((label, i) => (
                            <td className="max-md:empty:hidden md:py-2.5 md:pr-4" key={label}>
                                {row.facts[i] && (
                                    <>
                                        <span className="text-dim md:hidden">{label} </span>
                                        {row.facts[i]}
                                    </>
                                )}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    )
}
