---
name: website-pictures
description: Make a matching set of pictures for a website with Umber, the image app on this computer. Use when the user wants a hero image, section images, a share image (1200x630, og:image) or an icon for a site or landing page.
---

# Website pictures with Umber

You need Umber's MCP tools: `list_models`, `estimate_image`, `generate_image`, `compare` and `wait_for_generation`. If they are missing, ask the user to open Umber, go to Settings, open Agents, turn it on and press Connect next to this app. A new session has the tools.

## 1. Read the site and write the list

Read the page's copy, colours and layout. Then decide which pictures it needs and where each one goes. Do not add pictures the page has no place for.

| Picture     | Aspect ratio                   | Final size                  |
| ----------- | ------------------------------ | --------------------------- |
| Hero        | 16:9, or 4:5 beside the text   | Twice the width it shows at |
| Sections    | One ratio for all, such as 4:3 | The same                    |
| Share image | 16:9                           | Cropped to 1200x630         |
| Icon        | 1:1                            | 512x512, 180x180 and 32x32  |

Write one style line and use it word for word in every prompt. Name the medium, the light, the colours as hex values from the site and what stays out. For example: "Soft studio photo, morning light from the left, #f4efe6 background, #2f5d50 accents, no text, no people."

## 2. Ask about the price first

1. Call `list_models` with `kind: "image"`. Pick one connected model with a `references.max` of at least 1, because the other pictures follow the hero. `bestFor` and `defaultPrice` help you choose.
2. Call `estimate_image` for every picture and add up the totals. Compare them with what is left under `limits`.
3. Tell the user the list, the model and the total in dollars. Wait for a yes.

If the jobs you have open cost more than $1 together, Umber asks the user as well. Tell them to answer in Umber.

## 3. Make the hero

Create the folder for the pictures, then pass a file in it as `saveTo`:

```json
{
    "model": "<id from list_models>",
    "prompt": "<what the hero shows>. <style line>",
    "aspectRatio": "16:9",
    "saveTo": "/Users/me/site/public/images/hero.png"
}
```

Call `wait_for_generation` with the `jobId` until `status` is `succeeded` or `failed`. Use the `path` in the result, because Umber picks the file ending and never overwrites a file.

Look at the picture yourself. Then show it to the user and wait until they are happy with it. If they cannot choose a style, `compare` makes the same prompt with two to four models. Estimate that too.

## 4. Make the rest from the hero

Pass the hero's path in `references` for every other picture. Start each prompt with "Same style, light and colours as the reference image." and end it with the style line. You can submit them together, and Umber puts them in a queue.

- **Sections.** One subject each, taken from what that section says.
- **Share image.** Keep the subject in the middle, because the top and bottom are cropped. Leave text out, or keep it to a few words and check the spelling.
- **Icon.** One simple shape on a plain background. It has to be clear at 32 pixels.

## 5. Put them in the site

Resize and convert with what the project already uses, such as `sharp`. Without that, a Mac has `sips` and other systems often have ImageMagick:

```sh
sips --resampleWidth 1200 share.png --out og.png
sips --cropToHeightWidth 630 1200 og.png
magick share.png -resize 1200x630^ -gravity center -extent 1200x630 og.png
```

Serve the hero and the sections as WebP or AVIF, set `width` and `height` and write alt text. Point `og:image` at the full address of the share image. Open the page and check that the set looks like one.

## When something is refused

- Umber only saves in a folder that exists, inside the user's home and not in a hidden folder. In any other place, leave `saveTo` out and copy the file from `path`.
- If the user said no in Umber or a limit is reached, stop and tell them. Do not split the work to get under it, and do not switch to another service.
