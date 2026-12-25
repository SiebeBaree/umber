import { dialog } from 'electron'

/**
 * Stands between every way of leaving Umber and the runs that would be lost by
 * it. The app reports how many there are: those at work, and those that the
 * gallery had no room for. A run the maker can finish without Umber does not
 * count, because the next start picks it up.
 */
class QuitGuard {
    private runs = 0
    /** Set once someone chose to lose these runs, so the quit that follows goes through. */
    private agreed = false
    private asking = false
    /** Umber is on its way out, so a window that closes now is part of that. */
    leaving = false

    /** Whether leaving now would lose a run nobody has given up yet. */
    get holds(): boolean {
        return this.runs > 0 && !this.agreed
    }

    report(runs: number): void {
        // A run started since then was not part of the answer.
        if (runs > this.runs) this.agreed = false
        this.runs = runs
    }

    /** For when leaving did not work out. The runs are still here, so the next time asks again. */
    stayed(): void {
        this.agreed = false
        this.leaving = false
    }

    /** Leaves at once when nothing would be lost, and otherwise only after a yes. */
    before(leave: () => void): void {
        if (!this.holds) {
            leave()
        } else if (!this.asking) {
            void this.ask(leave)
        }
    }

    private async ask(leave: () => void): Promise<void> {
        this.asking = true
        try {
            const { response } = await dialog.showMessageBox({
                type: 'warning',
                message:
                    this.runs === 1
                        ? '1 run is not in your gallery yet. Quit and lose it?'
                        : `${this.runs} runs are not in your gallery yet. Quit and lose them?`,
                buttons: ['Stay', 'Quit'],
                defaultId: 0,
                cancelId: 0,
                noLink: true,
            })
            if (response === 0) return
            this.agreed = true
            leave()
        } catch (error) {
            console.warn('Umber could not ask before quitting', error)
        } finally {
            this.asking = false
        }
    }
}

/** One for the whole app, like the runs it counts. */
export const quitGuard = new QuitGuard()
