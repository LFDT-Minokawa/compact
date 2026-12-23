# Compact support for Vim and Neovim

Syntax highlighting and editor settings for Compact (`.compact`) files.

## What you get

- **Filetype detection:** `.compact` files get the filetype `compact`.
- **Syntax highlighting:** keywords, types, numbers, strings and comments. The
  keyword lists follow `compiler/parser.ss`.
- **Reserved words:** words that the compiler reserves for future use, such as
  `class` or `private`, are marked as errors.
- **Comment settings:** commands that comment a line, such as `gcc` in Neovim,
  use `//`.

## Install

The plugin is on the `vim-plugin` branch of this repository. Pick one way.

### lazy.nvim

```lua
{ "LFDT-Minokawa/compact", branch = "vim-plugin" }
```

### Neovim 0.12 or later, built-in plugin manager

```lua
vim.pack.add({
  { src = "https://github.com/LFDT-Minokawa/compact", version = "vim-plugin" },
})
```

### vim-plug

```vim
Plug 'LFDT-Minokawa/compact', { 'branch': 'vim-plugin' }
```

### No plugin manager

Neovim:

```sh
git clone --branch vim-plugin --single-branch \
  https://github.com/LFDT-Minokawa/compact \
  ~/.local/share/nvim/site/pack/compact/start/compact
```

Vim:

```sh
git clone --branch vim-plugin --single-branch \
  https://github.com/LFDT-Minokawa/compact \
  ~/.vim/pack/compact/start/compact
```
