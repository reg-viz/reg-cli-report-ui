# reg-cli-report-ui

![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/reg-viz/reg-cli-report-ui/ci.yml?branch=main&style=flat-square&link=https%3A%2F%2Fgithub.com%2Freg-viz%2Freg-cli-report-ui%2Factions%2Fworkflows%2Fci.yml)

> :gem: New face of reg-cli report UI.

This repository is the Report UI of [reg-viz/reg-cli][reg-cli]

## Screenshots

![open](./docs/images/open.png)
![close](./docs/images/close.png)
![viewer](./docs/images/viewer.png)

## Setup

This repository uses [pnpm](https://pnpm.io). The version is pinned in the `packageManager` field of `package.json`, and any pnpm v10 or later [installed globally](https://pnpm.io/installation) switches to it automatically. Do not use Corepack: the version bundled with Node.js 18 cannot run pnpm v12.

```bash
$ pnpm install
```

## Available scripts

The following list is scripts used during development.

### `pnpm dev`

```bash
$ pnpm dev
```

Launch the Report UI with the mock data.

### `pnpm build`

```bash
$ pnpm build
```

Generate the JavaScript file required to embed Report UI. This is usually called in [reg-viz/reg-cli][reg-cli].

### `pnpm typecheck`

```bash
$ pnpm typecheck
```

Run static type checking using TypeScript.

### `pnpm lint`

```bash
$ pnpm lint
```

Run Lint with ESLint.

### `pnpm format`

```bash
$ pnpm format
```

Format the source code using Prettier and ESLint.

### `pnpm storybook`

```bash
$ pnpm storybook
```

Launch the component catalog with Storybook.

### `pnpm scaffold`

```bash
$ pnpm scaffold
```

Generate a component template.

## Contribute

PRs welcome.

## License

[MIT License @ reg-viz](./LICENSE)

![reg-viz](https://raw.githubusercontent.com/reg-viz/artwork/master/repository/footer.png)

[reg-cli]: https://github.com/reg-viz/reg-cli
