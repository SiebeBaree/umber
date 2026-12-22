import { ShotGrid } from '../shot-grid'
import { PICTURE_MODEL } from '../template-model'
import { TemplateScreen } from '../template-screen'
import { useTemplates } from '../templates-context'
import { ProductBar } from './product-bar'

/** Pictures of a product: a few photos of it in, the six a shop page needs out. */
export function ProductPage() {
    const { actions, set } = useTemplates().product

    return (
        <TemplateScreen Bar={ProductBar} title="What are you selling?" titleHidden={set !== null}>
            {set === null ? null : (
                <ShotGrid actions={actions} model={PICTURE_MODEL} shots={set.shots} />
            )}
        </TemplateScreen>
    )
}
