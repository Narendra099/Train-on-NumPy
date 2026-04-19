# Train on NumPy

A lightweight browser extension game for practicing NumPy `ndarray` concepts.

## What it does

- Generates random NumPy-style ndarrays with random values
- Lets the user choose a topic tag from:
  - metrics like `shape`, `ndim`, `size`, `dtype`, `itemsize`, `nbytes`, `strides`, and `len(arr)`
  - summaries like `min`, `max`, `sum`, `mean`, `std`, and `var`
  - structure topics like `arr.T`, `reshape`, `flatten`, and `squeeze`
- Keeps generating new questions for the currently selected tag until the user switches tags
- Uses a point system:
  - `+5` for each correct answer
  - `-1` when the user uses a hint
- Starts in text answer mode and also supports an optional voice answer mode
- In voice mode, the user can speak the answer and say `submit answer` to submit only the answer text
- Shows result feedback in a popup with:
  - correct or wrong status
  - the actual answer
  - a hidden reason revealed only after clicking **Show Reason**

## Project files

- `manifest.json` - Chrome/Edge extension manifest
- `popup.html` - popup markup
- `popup.css` - popup styling
- `popup.js` - ndarray generation and game logic

## Load the extension

1. Open Chrome or Edge.
2. Go to the extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
3. Turn on **Developer mode**.
4. Click **Load unpacked**.
5. Select this project folder.

## Notes

- The UI accepts shapes like `(2, 3)`, `2, 3`, or `(4,)`.
- The score is tracked only in the current browser session.
- Arrays are displayed in a NumPy-style `array(...)` representation.
- Voice mode relies on the browser speech-recognition API and works best in Chromium-based browsers like Chrome or Edge.

## Future goals

- Add email-based login so scores can be linked to users
- Store points in a database for persistent score tracking and leaderboards
