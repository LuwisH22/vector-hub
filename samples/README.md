# Code samples

Four small pieces of Vector HUB, copied from the app with their tests. I shortened some comments and left out the tests that need the rest of the app.

| File | What it does |
|---|---|
| [event-collisions.ts](event-collisions.ts) | Places overlapping calendar events side by side, and gives an event its full width back when nothing is next to it. |
| [connection-machine.ts](connection-machine.ts) | Tracks whether the app is offline, reconnecting or caught up, so the banner can tell people whether a message will send. |
| [money.ts](money.ts) | Keeps money in whole cents, and reads amounts typed as `1.500.000,50` or `1,500,000.50`. |
| [semver.ts](semver.ts) | Compares two app versions, to decide whether someone has to update. |

To run the tests, with Node 22 or newer:

```sh
cd samples
npm install
npm test
```
