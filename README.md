<p align="center">
  <img src=".github/assets/banner.png" alt="Umber" width="760">
</p>

<p align="center">
  <a href="https://github.com/SiebeBaree/umber/releases/latest"><img src="https://img.shields.io/github/v/release/SiebeBaree/umber?label=release&color=3164e4" alt="Latest release"></a>
  <a href="https://github.com/SiebeBaree/umber/releases"><img src="https://img.shields.io/github/downloads/SiebeBaree/umber/total?color=3164e4" alt="Downloads"></a>
  <img src="https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux-9A5B2C" alt="Platforms: macOS, Windows, Linux">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/SiebeBaree/umber?color=9A5B2C" alt="MIT license"></a>
</p>

Umber is a free desktop app that makes images and video with your own API keys, for you or for your coding agent. Claude Code or Codex asks for a picture, and the file lands in your project. You pay the maker of the model and Umber adds nothing. There is no account and no subscription.

One key is enough to start: OpenRouter, Google, OpenAI, Black Forest Labs, ByteDance, Kling, Alibaba, Runway, Ideogram, Recraft, MiniMax, xAI or ImagineArt. [umber.cc/prices](https://umber.cc/prices) has every model and what it costs.

## Download

Grab the installer for your machine from the [latest release](https://github.com/SiebeBaree/umber/releases/latest).

| Platform | Asset                                                                          |
| -------- | ------------------------------------------------------------------------------ |
| macOS    | `Umber-<version>-arm64.dmg` (Apple Silicon only, Intel Macs are not supported) |
| Windows  | `Umber-<version>-x64.exe`                                                      |
| Linux    | `Umber-<version>-x86_64.AppImage`                                              |

**macOS.** Signed and notarized. Drag Umber to Applications and open it.

**Windows.** Not signed yet, so SmartScreen shows "Windows protected your PC" on first run. Choose _More info_, then _Run anyway_. The UAC prompt names an unknown publisher for the same reason.

**Linux.** Mark the AppImage executable and run it:

```bash
chmod +x Umber-*.AppImage && ./Umber-*.AppImage
```

The app checks for new releases on launch and tells you in settings when one is available.

## What it does

- **Many models, one composer.** Nano Banana 3, GPT Image 2.6, FLUX, Seedream, Ideogram and Recraft for images. Seedance, Kling, Omni Flash, Wan and Gen-4.5 for video. Send one prompt to a few of them and keep the best.
- **The price first.** The Generate button shows what a run costs before you start it.
- **Templates.** Pick your profile, app, website or product, add your photos and Umber writes the prompts for a whole set.
- **Agents.** Umber has a local MCP server for Claude Code, Codex, Cursor and other agents on your computer.

## Use it from Claude Code or Codex

Turn on **MCP** in Settings and press **Connect** next to your agent. Start a new session and ask for a picture. An agent can spend $5 a day until you change that, and Umber asks you before a job over $1. [docs/MCP.md](docs/MCP.md) has the manual setup and every tool.

## Where things go

- **Your files** are in a folder you choose, `Pictures/Umber` by default. A hidden `.umber` folder next to them has the prompt and settings of each one.
- **Your keys** are encrypted with your operating system's keychain. Your own keys never touch our server.
- **Your prompts** go straight to the maker with your own key, and through OpenRouter when you connect that. What they keep is up to them, and [umber.cc/privacy](https://umber.cc/privacy) lists it.

## Building from source

You need Node 24 and pnpm 11 (`corepack enable`).

```bash
pnpm install
pnpm dev
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full development setup and [docs/RELEASING.md](docs/RELEASING.md) for how releases are built.

## Security

See [SECURITY.md](SECURITY.md) for how to report a vulnerability.

## License

[MIT](LICENSE)
