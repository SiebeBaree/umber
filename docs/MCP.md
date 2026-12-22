# Umber MCP

Umber has an MCP endpoint for agents on your computer. They generate images and videos with the provider keys already in Umber, and the results land in the same gallery and usage history.

The endpoint is part of the Umber app. Nothing is hosted and there is no separate process to install. It listens on `127.0.0.1` only, so other computers cannot reach it.

## Connect an agent

Turn on **MCP** in Umber's Settings. The endpoint is `http://127.0.0.1:19432/mcp`, uses Streamable HTTP and needs no authentication.

**Copy for agent** copies these steps, so you can also paste them into any agent and let it do the setup.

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

Start a new session after adding the server. If you set Umber up in T3 Code, skip the Claude Code and Codex steps, or those agents list it twice.

## Tools

| Tool                  | What it does                                                              | Spends money |
| --------------------- | ------------------------------------------------------------------------- | ------------ |
| `list_models`         | Lists image or video models, with the settings each connected one accepts | No           |
| `estimate_image`      | Checks an image request, returns its estimated cost and remaining limits  | No           |
| `estimate_video`      | Does the same for a video request                                         | No           |
| `generate_image`      | Starts up to four images and returns a `jobId`                            | Yes          |
| `generate_video`      | Starts one clip and returns a `jobId`                                     | Yes          |
| `wait_for_generation` | Waits up to 45 seconds for a job, then returns its status or its files    | No           |
| `get_creation`        | Returns a gallery item by id, with a new copy of its file                 | No           |

A video takes minutes, so the agent calls `wait_for_generation` until `status` is `succeeded` or `failed`. Codex stops a tool call after 60 seconds by default, which is why one call does not wait for the whole clip.

Umber runs one image job and one video job for agents at a time. You can keep generating in the app meanwhile.

### Files

Agents pass reference images and video frames as absolute paths. Umber reads PNG, JPEG and WebP files of up to 10 MiB each and 100 MiB per request. It checks the file's contents and refuses anything that is not an image. On macOS, the system may ask once whether Umber can read a folder such as Documents.

Results come back as paths too. These are copies in Umber's own data folder, and Umber deletes them when it quits. The agent has to copy the ones you want in your project. The originals stay in the gallery.

## Access and spending limits

Settings decide what agents may generate: images, videos or both. Only images are allowed until you change it. When a kind is off, its tools tell the agent to ask you.

You can add spending limits over 1, 7 or 30 days, or over all time. The windows roll, so "$2 every 7 days" covers the last 7 days and not a calendar week. Before it calls a provider, Umber adds the request's estimate to what agents already spent and what is still running. If that passes a limit, it refuses the request. While you have a limit, it also refuses requests it cannot price.

Limits count Umber's catalog estimates, not your provider's bill. What you generate in the app does not count.

## Good to know

- Any program on your computer can use the endpoint while MCP is on. It never returns provider keys. Umber refuses requests from web pages.
- Umber has to be running. On macOS you can close the window and it keeps working. On Windows and Linux, closing the last window quits Umber.
- Turning MCP off stops new requests at once. A job that already started finishes and is saved. Turn MCP back on to read its result.
- Umber remembers the last 32 jobs until it quits. After a restart, look in the gallery before you generate again.
- **Erase all data** turns MCP off and clears its jobs, limits and recorded spend. It waits until no agent job is running.
- If another program uses port 19432, Settings says so. Close that program, then turn MCP off and on.

## Coming from the HTTP API

Umber 0.5.7 and older had an HTTP API on the same port. MCP replaces it, and the `/v1` routes and `/llms.txt` are gone. Your access setting, limits and recorded spend carry over. Remove any instruction that tells an agent to read `http://127.0.0.1:19432/llms.txt`.
