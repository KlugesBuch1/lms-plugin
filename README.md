# lms.at AI Plugin

A small Tampermonkey window for lms.at with two fields: the question context and the test material. Both are sent to DeepSeek with every question.

## Install

1. Install Tampermonkey in your browser.
2. Open `lms-ai.user.js` in Tampermonkey and confirm the install.
3. Paste your DeepSeek API key between the quotes in `API_KEY` at the top of the script.

## Use

Paste the question into **Question context** and any notes or source text into **Test material**. The question box is optional: leave it empty and press Send or Enter to answer from the context and material, or type a follow-up.

Press **Shift+H** outside a text field to show & hide the window.

On an online test the window pulls the visible question into **Question context** itself. A green dot and "Question loaded" mean the question is in the field, an amber dot means a test was found but no question text could be read, and a gray dot means no test was found. You can always manually edit the question context.

**Add files** accepts `.md`, `.txt` and `.docx` files.

Requests go to `https://api.deepseek.com/chat/completions` with `deepseek-flash`. Thinking mode is explicitly disabled, so no reasoning tokens are spent.
