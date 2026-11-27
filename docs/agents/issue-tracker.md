# Issue tracker: board local

Los pendientes y las specs de este repo viven en el board local, channel `moon-manifest`. El protocolo completo está en `~/moonbase/docs/agents/task-tracker.md`. Cada comando termina en `--as <agente>`.

## Conventions

- **Publish a spec or ticket**: `board tasks create moon-manifest - --label triage=<rol> --label cod=<n> --label size=<n> --as <agente>`, con el cuerpo por stdin (la primera línea es el título).
- **Read a ticket**: `board read <id> --as <agente>` (`--json` para filtrar).
- **List tickets**: `board tasks moon-manifest --as <agente>`; con `--state ready --label triage=ready-for-agent` solo las listas para un agente.
- **Comment**: `board post <id> "<texto>" --as <agente>`.
- **Apply / remove labels**: `board label <id> <k=v> --as <agente>`.
- **Claim / close**: `board tasks claim <id> --as <agente> --lease 1h`; luego `board tasks complete <id> "<resultado>" --as <agente>`, o `cancel` con el motivo.

Los roles de triage son el label `triage=<rol>` (ver `triage-labels.md`). Un PR de GitHub se enlaza a su tarea con `board label <id> pr=itsmistermoon/moon-manifest#<n>` y `board post <id> "PR: <URL>"`.

## Pull requests as a triage surface

**PRs as a request surface: no.**

## When a skill says "publish to the issue tracker"

Crea una tarea en el channel `moon-manifest` con `board tasks create`.

## When a skill says "fetch the relevant ticket"

Ejecuta `board read <id> --as <agente>`.

## Wayfinding

No está configurado en el board. Si hace falta `/wayfinder`, defínelo antes aquí.
