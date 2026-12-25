import { ShotRow } from '../shot-grid'
import { PICTURE_MODEL } from '../template-model'
import { TemplateScreen } from '../template-screen'
import { useTemplates } from '../templates-context'
import type { WebsiteApi } from './use-website-set'
import { WebsiteBar } from './website-bar'
import { directionsOf, followUpsOf, websiteStage, type WebsiteSet } from './website-set'

function Pictures({ set, website }: { readonly set: WebsiteSet; readonly website: WebsiteApi }) {
    const { actions, pick } = website
    const followUps = followUpsOf(set)

    return (
        <div className="flex flex-col gap-3">
            <ShotRow
                actions={actions}
                model={PICTURE_MODEL}
                onPick={pick}
                picked={set.picked}
                shots={directionsOf(set)}
            />
            {followUps.length === 0 ? null : (
                <ShotRow actions={actions} model={PICTURE_MODEL} shots={followUps} />
            )}
        </div>
    )
}

/** Pictures for a website: a sentence in, three directions, then everything that fits the chosen one. */
export function WebsitePage() {
    const { website } = useTemplates()
    const { brief, set } = website
    const picking = websiteStage(set, brief) === 'pick'

    return (
        <TemplateScreen
            Bar={WebsiteBar}
            title={picking ? 'Pick a direction' : 'What is your website about?'}
            titleHidden={set !== null && !picking}
        >
            {set === null ? null : <Pictures set={set} website={website} />}
        </TemplateScreen>
    )
}
