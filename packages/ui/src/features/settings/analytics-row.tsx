import { useEffect, useState } from 'react'

import { Switch } from '../../components/ui/switch'
import type { AnalyticsBridge } from '../analytics/contract'
import { useNotifications } from '../notifications/notifications-context'
import { Row } from './rows'

const TITLE = 'Share how you use Umber'

/** The way out of the analytics. A build that sends nothing has no line for it. */
export function AnalyticsRow({ analytics }: { readonly analytics: AnalyticsBridge }) {
    const { notify } = useNotifications()
    const [isOn, setOn] = useState<boolean | null>(null)

    useEffect(() => {
        analytics
            .isOn()
            .then(setOn)
            .catch(() => null)
    }, [analytics])

    if (isOn === null) {
        return null
    }

    const change = (next: boolean) => {
        setOn(next)
        analytics.setOn(next).catch(() => {
            setOn(isOn)
            notify({ title: 'Umber could not save your choice', body: 'Try again.' })
        })
    }

    return (
        <Row detail="Pages, models and prices. Never your words, pictures or keys." title={TITLE}>
            <Switch checked={isOn} label={TITLE} onChange={change} />
        </Row>
    )
}
