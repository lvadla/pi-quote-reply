# Using pi-quote-reply

Run `/quote` in fullscreen Pi to select a completed agent message.

## Choose a message

| Key | Action |
| --- | --- |
| h, k, Left, Up | Previous message |
| l, j, Right, Down | Next message |
| Enter | Select text within the message |
| Escape or Ctrl+C | Cancel |

## Select text

| Key | Action |
| --- | --- |
| h, Left | Previous unit |
| l, Right | Next unit |
| k, Up | Unit above |
| j, Down | Unit below |
| Shift + arrows or h/j/k/l | Extend selection to the next unit in that direction |
| Tab | Shrink selection level |
| Shift+Tab | Expand selection level |
| Enter | Insert the quote into the editor |
| Escape | Return to message selection |
| Ctrl+C | Cancel |

Text selection starts at the first block. Use Tab to select smaller passages, such as sentences or words. On a table, Tab selects the header row; use the navigation keys to select another row. Shift+Tab returns to the whole table. A row quote contains just that row’s Markdown, not a standalone table. To quote the whole message, expand with Shift+Tab until it is selected.

Hold Shift while navigating to extend a contiguous quote from the starting unit to the moving endpoint. For example, from list item 3, Shift+Up selects items 2–3; another Shift+Up selects 1–3. Reversing direction shrinks the range and can extend past the starting unit in the other direction. Shift+h/j/k/l (H/J/K/L) works like Shift+arrows. This works at every selection level, including blocks, list items, sentences, words, and table rows.

The quote includes the original Markdown between the endpoints, in source order. Vertical word movement can therefore include intervening words on multiple lines; it is not a rectangular selection. Selecting from a table header through a body row also includes the Markdown alignment delimiter between them.

Plain navigation moves from the active endpoint and returns to a single unit. Tab and Shift+Tab end the extended selection and change level at that endpoint. Escape returns to message selection and clears the range. Selections stay within one agent message.

Enter inserts the selected Markdown as a blockquote, with the cursor below it. Write your reply and use Pi's normal controls to send or queue it.

## Availability and limitations

- You can quote completed messages while the agent works. New messages become selectable automatically once completed.
- Thinking and tool results are not selectable. If a block's text mapping fails, you can still select the whole block and move to other blocks. This includes tables that Pi displays as raw Markdown when the terminal is too narrow.
- Successful compaction closes selection when Pi rebuilds the transcript.
- Partial quotes can contain incomplete Markdown syntax. Matching rendered text to source is heuristic; transformed content such as rendered math may map incorrectly. Check the inserted quote before sending.
