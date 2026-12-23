# Plan usage

What is left on your AI plans and accounts, in Pi Roam. A port of
[pi-lean-usage](https://www.npmjs.com/package/pi-lean-usage), a Pi CLI extension.

<img alt="Every plan's limits and balance in a popup above the message box" src="https://unpkg.com/@awesamarth/pi-roam-usage/screenshot.png" width="258">

```sh
pi-roam plugin install npm:@awesamarth/pi-roam-usage
```

Or **Add plugin** on Pi Roam's Plugins page, with `npm:@awesamarth/pi-roam-usage`.

- **Beside the context, under the message box:** the current model's plan, as a ring (what is left of the 5h
  limit) with its 5h and weekly limits. Nothing for a model of another provider.
- **Every plan and account:** click it, or press Cmd+Shift+U (Ctrl+Shift+U off a Mac), for each limit, when it
  resets and whether it lasts until then. The line on a bar is where an even use would be.

Nothing to set up: it finds the logins other tools keep on the machine Pi Roam runs on, whichever account Pi Roam itself
is signed in with. One without a login isn't shown.

| Provider | Shows | Login |
| --- | --- | --- |
| Claude | 5h, weekly and Fable limits | Claude Code |
| Codex | 5h and weekly limits | Codex CLI |
| DeepSeek | Balance | OpenCode |
| Z.AI | Coding Plan limits (untested with a live plan) | OpenCode |

Keys and tokens go only to their own provider and are never stored, logged or refreshed. When a login expires, run
`claude` or `codex` once. Only an owner of the Pi sees any of it. Most of these endpoints are undocumented, so they may
change.
