# Card photos: prompts and decisions

Issue #125. Built with Claude Code in a cloud session from my Mwedi Threads project (thread "Add note photos to sewing project cards").

## Prompts I gave

1. Original ask: "Notes need optional photo updates as well that become the project card in the sewing room as well"
2. On the Yarn studio: the photos I add to progress notes should take over the words on the project card (for example Roxanne's blanket on My projects).
3. "Let's mock up some images and we can see what they look like in both formats" (photo only, or photo with a small name strip)
4. "Can we not trust the maker to know their fabric and choices?"
5. "I go B" and "That is what I want"
6. "Build it out"

## Decisions

- **Both studios.** Sewing room notes get an optional photo, like Yarn studio notes already had.
- **The maker picks the card photo.** "Use as card photo" on a note with a photo (the ⋯ menu on web, a button under the photo on phone). In the Sewing room a fabric's print can be picked too, from Supplies on the project page. The app never picks for the maker.
- **Photo only (B).** The card shows the photo with no words on it. Mockups are in the project files under `card-photos/`.
- **Until the maker picks:** the card stays as it was: the name on yarn projects, the first fabric's print on sewing projects.
- **If the picked photo goes** (note deleted, photo removed, fabric taken off the project), the card goes back to how it was before the pick.
- **One photo per note**, the same as yarn notes.
- **Where it shows:** the project cards (Projects boards and Overview) and the pinned picture at the top of the project page, on web and phone.
