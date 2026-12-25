import { Tabs } from '../../components/ui/tabs'
import { HeadRow } from '../navigation/head-row'
import { useGo, type SettingsTab } from '../navigation/where'
import { AgentsTab } from './agents-tab'
import { GeneralTab } from './general-tab'
import { KeysTab } from './keys-tab'
import { ShortcutsTab } from './shortcuts-tab'
import { UsageTab } from './usage-tab'

const TABS = [
    { value: 'keys', label: 'Keys' },
    { value: 'agents', label: 'Agents' },
    { value: 'usage', label: 'Usage' },
    { value: 'general', label: 'General' },
    { value: 'shortcuts', label: 'Shortcuts' },
] as const satisfies readonly { readonly value: SettingsTab; readonly label: string }[]

const PAGES = {
    keys: KeysTab,
    agents: AgentsTab,
    usage: UsageTab,
    general: GeneralTab,
    shortcuts: ShortcutsTab,
} as const satisfies Readonly<Record<SettingsTab, () => React.ReactNode>>

export function SettingsPage({ tab }: { readonly tab: SettingsTab }) {
    const go = useGo()
    const Page = PAGES[tab]

    return (
        <>
            <HeadRow>
                <Tabs
                    label="Settings"
                    onChange={(next) => go.to({ page: 'settings', tab: next }, { replace: true })}
                    tabs={TABS}
                    value={tab}
                />
            </HeadRow>
            <div
                className="absolute inset-x-0 top-12 bottom-0 overflow-y-auto scrollbar-none"
                key={tab}
            >
                <Page />
            </div>
        </>
    )
}
