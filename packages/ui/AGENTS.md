# The Umber UI

Read this before you add or change anything that people see.

## How a window is built

- **The backdrop** is the soft blue behind everything. New stands on it, with nothing around it.
- **The sheet** is the one white surface. The gallery, a run, an open picture and Settings come up on it.
- **The bar** is the one place to type and to act. It is the composer, the search field, the bar of an open picture and the bar of a selection. It moves between those instead of being replaced. It also tells what happened: it grows a tab with the news, and comes up with it on a page that has no bar.
- **The strip** has New, Gallery and Settings. A page has one row at the top (`HeadRow`). Everything else on screen is pictures.

## Where something new goes

| What it is about             | Where it goes                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------- |
| Making pictures              | The panel of the bar: `bar/recipe-options.tsx`                                   |
| One picture                  | An icon at the top of `piece/piece-page.tsx`, only when people need it every day |
| Many pictures                | `bar/selection-bar.tsx`                                                          |
| The whole app                | A `Row` in one of the tabs of Settings                                           |
| Something that happened      | The bar tells it, with `notify`. With `undoWith` when it can be taken back       |
| Money or files that would go | A question first, in the place where someone pressed                             |

There is no menu for the rest. What people do not need often is left out. If something fits nowhere, do not add a sidebar, a toolbar or a floating card. Make a few static mocks and ask which one it should be.

## Look

- `src/styles.css` has every colour, size, corner and shadow. Tailwind's own scales are off, so `text-lg` or `bg-gray-100` does nothing. Use what is there before you add to it.
- Use the parts in `components/ui`: `Button`, `IconButton`, `PopoverContent`, `Tabs`, `Switch`, `Slider`, `DialogContent`. One `accent` button on a screen.
- Text is 14px, a prompt 15px, a tip, a count or a chart 13px and a heading 16px. Only the question on New and the total on Usage are large.
- Group with space. No cards or pills around things, no small grey labels above sections and no subtitles that explain.
- An `IconButton` takes a `label`. Its tip and its name for a screen reader come from that.
- No notes that explain how Umber works, no suggested prompts and no clever extras beside what someone came for.
- Copy is short and in sentence case. People make a **picture** or a **video**, never an image, a clip or a creation. No em dashes.

## Movement

- A picture flies from where it was to where it goes. Put it in a `Frame` with its id and that happens by itself.
- What someone can interrupt goes along a spring from `lib/springs.ts`, with `glide`, so it can turn around halfway. What only answers them, like a button, is a short animation that runs once.
- Everything is at its place at once for people who asked for less motion. The stylesheet does that for CSS, and `prefersStill` for the rest.
- Animate `transform` and `opacity`. Anything else needs a reason, like the one time that a new picture develops.
- Tabs answer when the pointer goes down (`lib/on-press.ts`), not when it comes back up.
- Nothing repeats: no spinners, pulses or shimmer. The one exception is the picture that is being made (`pictures/waiting.tsx`), which only moves layers that the GPU already has. Umber uses no CPU when nobody touches it, and it has to stay like that.

## Code

- The React Compiler memoizes, so there is no `useMemo`, `useCallback` or `memo`. The tests fail on a component that it cannot read.
- The address says which page is open (`navigation/where.ts`). `shell` draws the window around it.
- What is in the bar belongs to its page (`create/use-drafts.ts`) and stays there until it is sent.
- Pictures live in IndexedDB (`gallery/creations-db.ts`). Older versions of Umber wrote rows without the newer fields, and those rows still have to show.
- A list of pictures shows small copies (`Still`, `Photo`), never the files.
