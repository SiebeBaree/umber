# Umber MCP

Umber has an MCP endpoint for agents on your computer. They generate images and videos with the provider keys already in Umber, and the results land in the same gallery and usage history.

The endpoint is part of the Umber app. Nothing is hosted and there is no separate process to install. It listens on `127.0.0.1` only, so other computers cannot reach it.

## Connect an agent

Open **Settings**, then **Agents**, and turn on **Let agents on this computer use Umber**. The page lists Claude Code, Codex and Cursor when they are on your computer. Press **Connect** next to one, then start a new session in it.

Nothing changes until you press Connect. For Claude Code and Codex, Umber runs the command below. For Cursor, it adds one entry to `~/.cursor/mcp.json`, leaves the rest as it was and keeps the file from before the first change as `mcp.json.umber-backup`. If the app already has another server named `umber`, Claude Code refuses to replace it and Umber says it could not change Claude Code. Remove that entry first. The cross next to a connected app takes Umber out of it again.

For any other app, **Copy setup** copies a short text with the address and the commands. Paste it into the agent and let it do the setup. The endpoint is `http://127.0.0.1:19432/mcp`, uses Streamable HTTP and needs no authentication.

### T3 Code

Open **Settings → Tools**, add a server named `umber` and enter the URL. T3 Code passes it to the Claude, Codex and other agents it runs. The same entry in `~/.t3/userdata/settings.json`:

```json
{
    "mcpServers": {
        "umber": { "url": "http://127.0.0.1:19432/mcp" }
    }
}
```

T3 Code needs to run on the same computer as Umber. A thread on another machine has its own `127.0.0.1`.

### Claude Code

```sh
claude mcp add --transport http --scope user umber http://127.0.0.1:19432/mcp
```

### Codex

```sh
codex mcp add umber --url http://127.0.0.1:19432/mcp
```

### Cursor

Add this to `~/.cursor/mcp.json`:

```json
{
    "mcpServers": {
        "umber": { "url": "http://127.0.0.1:19432/mcp" }
    }
}
```

Start a new session after adding the server. If you set Umber up in T3 Code, skip the Claude Code and Codex steps, or those agents list it twice.

## Tools

| Tool                  | What it does                                                                   | Spends money |
| --------------------- | ------------------------------------------------------------------------------ | ------------ |
| `list_models`         | Lists image or video models, with the price and settings of each connected one | No           |
| `estimate_image`      | Checks an image request, returns its estimated cost and remaining limits       | No           |
| `estimate_video`      | Does the same for a video request                                              | No           |
| `generate_image`      | Starts up to four images and returns a `jobId`                                 | Yes          |
| `generate_video`      | Starts one clip and returns a `jobId`                                          | Yes          |
| `compare`             | Makes one prompt with two to four image models and returns one `jobId`         | Yes          |
| `wait_for_generation` | Waits up to 45 seconds for a job, then returns its status or its files         | No           |
| `get_creation`        | Returns a gallery item by id, with a new copy of its file                      | No           |

A video takes minutes, so the agent calls `wait_for_generation` until `status` is `succeeded` or `failed`. Codex stops a tool call after 60 seconds by default, which is why one call does not wait for the whole clip.

Umber runs three image jobs and three video jobs for agents at a time. The rest wait their turn with the status `queued`. Umber holds 50 jobs in total and refuses more until one is done. You can keep generating in the app meanwhile.

### Choosing a model

For each connected model, `list_models` gives `defaultPrice`, the estimated cost in USD of one image or one second of video with the default settings. `paidThrough` names the key that pays for it. `bestFor` says what a model is good at, for the models Umber recommends. For video, `firstFrame` and `lastFrame` say which frames a model takes. Umber refuses the others before it spends anything.

`compare` sends the same prompt to every model it is given, one image each. It is one job with one total price. The images sit side by side in Umber, and the agent gets one entry in `results` per model. If one model fails, the others still count.

### Files

Agents pass reference images and video frames as absolute paths. Umber reads PNG, JPEG and WebP files of up to 10 MiB each and 100 MiB per request. It checks the file's contents and refuses anything that is not an image. On macOS, the system may ask once whether Umber can read a folder such as Documents.

Results come back as paths too. With `saveTo`, the agent chooses where they go: a folder that exists, or a file name in one, such as `/Users/me/site/public/hero.png`. Umber is strict about that path.

- It has to be absolute and inside your home folder. Umber follows links first and checks where they lead.
- Hidden folders, `Library` and `AppData` are refused. That includes git worktrees in a folder such as `.worktrees`.
- Umber only adds files. If `hero.png` is taken, the new file is `hero-2.png`.
- The name has to end in an image or video format. The file gets the ending of the format the model made, so `hero.png` can become `hero.webp`.

Umber checks the path before anything is paid for. If the folder goes away before the result is ready, the agent gets a copy in Umber's own folder and a note.

Without `saveTo`, results are copies in Umber's own data folder, and Umber deletes them when it quits. The agent has to copy the ones you want in your project. In both cases the originals stay in the gallery.

## Access and spending limits

Settings decide what agents may generate: images, videos or both. Only images are allowed until you change it. When a kind is off, its tools tell the agent to ask you.

A new install starts with a limit of $5 a day. If you used MCP in an older version, your settings stay as they were.

You can change that limit, or add others over 1, 7 or 30 days, or over all time. The windows roll, so "$2 every 7 days" covers the last 7 days and not a calendar week. Before it calls a provider, Umber adds the request's estimate to what agents already spent and what is still running. If that passes a limit, it refuses the request. While you have a limit, it also refuses requests it cannot price.

Limits count what a provider says it charged. Most do not say, and then Umber's catalog estimate counts. That is not your provider's bill. A job counts at its estimate as soon as it starts. If Umber quits or crashes before the job is done, that estimate stays. A run that failed after the provider accepted it counts too, because you may still pay for it. So does one whose connection dropped before the provider answered. A run that could not connect at all does not count. If only some images of a run fail that way, those count next to the ones you got. What you generate in the app does not count.

### Umber asks above $1

When the jobs an agent has open cost more than $1 together, Umber asks you before it starts the job that goes past it. The question names the agent, the amount and what it wants to make. If you are in another app, you also get a notification.

- **Allow once** starts the jobs in the question.
- **Allow until $5.00 today** also lets that agent go on without asking, until agents have spent that amount today. The amount is your daily limit. Without one, it is the next multiple of $5.
- **No** refuses the jobs. The agent has to ask for everything after that, until you say yes again.

If you do not answer within 5 minutes, that is a no. Until you answer, the jobs are `queued`. Umber also asks when it cannot price a job and you have no limits. The agent's name is what the app calls itself, so do not take it as proof.

## Pictures for a website

[`skills/website-pictures`](../skills/website-pictures/SKILL.md) teaches an agent to make a matching set for a site: a hero, section images, a share image and an icon. It asks you about the price first. To use it in Claude Code, copy the folder to `~/.claude/skills`.

## Good to know

- Any program on your computer can use the endpoint while agents are turned on. It never returns provider keys. Umber refuses requests from web pages.
- Umber has to be running. On macOS you can close the window and it keeps working. On Windows and Linux, closing the last window quits Umber.
- Turning agents off stops new requests and queued jobs. A job that already started finishes and is saved. Turn agents back on to read its result.
- Umber remembers the last 100 jobs until it quits. Queued jobs are gone after that, and nothing was paid for them. For a job that was running, look in the gallery before you generate again.
- **Erase everything** turns agents off, clears its jobs and recorded spend and puts the limit back to $5 a day. It refuses while an agent job is queued or running.
- If another program uses port 19432, Settings says so. Close that program, then turn agents off and on.

## Coming from the HTTP API

Umber 0.5.7 and older had an HTTP API on the same port. MCP replaces it, and the `/v1` routes and `/llms.txt` are gone. Your access setting, limits and recorded spend carry over. Remove any instruction that tells an agent to read `http://127.0.0.1:19432/llms.txt`.
