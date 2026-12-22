import { AssetStrip } from './asset-strip'
import type { AssetSlot, ComposerAssets } from './use-composer-assets'

interface ComposerAttachmentsProps {
    readonly assets: ComposerAssets
    readonly onOpen: (slot: AssetSlot) => void
}

/** What sits above the prompt: the change notice, then the attached files. */
export function ComposerAttachments({ assets, onOpen }: ComposerAttachmentsProps) {
    return (
        <>
            {assets.notice === null ? null : (
                <output className="block px-3 pt-1 pb-2 text-[12px] text-muted">
                    {assets.notice}
                </output>
            )}

            {assets.assets.length === 0 ? null : (
                <AssetStrip
                    assets={assets.assets}
                    capabilities={assets.capabilities}
                    onOpen={onOpen}
                    onRemove={assets.remove}
                />
            )}
        </>
    )
}
