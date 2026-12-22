import assert from "node:assert";
import { describe, it } from "node:test";
import { rgbColor } from "../src/colors.ts";
import { CellAttr, CellBuffer, cellColor } from "../src/dom/cell-buffer.ts";
import { type CursorPosition, paintDocument, TuiDocument } from "../src/dom/document.ts";
import { dispatchEvent, ScrollView } from "../src/dom/element.ts";
import { TuiKeyboardEvent, TuiPasteEvent } from "../src/dom/events.ts";
import { layoutDocument } from "../src/dom/layout.ts";
import { DocumentPointer, type PointerInput } from "../src/dom/pointer.ts";
import { TextBlock } from "../src/dom/text.ts";
import {
	collapseSelectionSymbol,
	handleKeySymbol,
	handlePasteSymbol,
	Input,
	TextArea,
	type TextControl,
} from "../src/dom/text-control.ts";
import { describeKeyEvent, setKittyProtocolActive } from "../src/keys.ts";
import { CURSOR_MARKER } from "../src/tui.ts";

function createTestEnv(columns = 24, rows = 8, options: { showHardwareCursor?: boolean; copyOnSelect?: boolean } = {}) {
	const copied: string[] = [];
	let buffer = new CellBuffer(columns, rows);
	let cursor: CursorPosition | null = null;
	const document = new TuiDocument({
		requestRender: () => {},
		...(options.showHardwareCursor === undefined ? {} : { showHardwareCursor: () => options.showHardwareCursor! }),
		copyToClipboard: (text) => copied.push(text),
		copyOnSelect: () => options.copyOnSelect === true,
	});
	const pointer = new DocumentPointer(document);
	const render = (): string[] => {
		layoutDocument(document, columns, rows);
		buffer = new CellBuffer(columns, rows);
		cursor = paintDocument(document, buffer);
		return Array.from({ length: rows }, (_, y) => buffer.rowText(y).trimEnd());
	};
	const sendKey = (control: TextControl, sequence: string): boolean => {
		const info = describeKeyEvent(sequence);
		const event = new TuiKeyboardEvent("keydown", { ...info, sequence });
		if (!dispatchEvent(control, event, true)) return false;
		return control[handleKeySymbol](event);
	};
	const sendPaste = (control: TextControl, text: string): boolean => {
		const event = new TuiPasteEvent(text);
		if (!dispatchEvent(control, event, true)) return false;
		return control[handlePasteSymbol](event.text);
	};
	return {
		document,
		pointer,
		copied,
		render,
		sendKey,
		sendPaste,
		buffer: () => buffer,
		cursor: () => cursor,
	};
}

function ptr(type: PointerInput["type"], x: number, y: number, extra: Partial<PointerInput> = {}): PointerInput {
	return { type, x, y, button: type === "move" ? "none" : "left", shift: false, alt: false, ctrl: false, ...extra };
}

describe("DOM Input and TextArea", () => {
	it("renders Input placeholder, ghostText, horizontal scroll, and password masking without CURSOR_MARKER", () => {
		const env = createTestEnv(12, 3);
		const input = new Input();
		input.placeholder = "Type here";
		env.document.root.append(input);
		input.focus();

		assert.deepStrictEqual(env.render()[0], "Type here");
		assert.deepStrictEqual(env.cursor(), { row: 0, col: 0 });
		assert.strictEqual(env.buffer().attrs[0], CellAttr.Dim);
		assert.strictEqual(env.buffer().rowText(0).includes(CURSOR_MARKER), false);

		for (const ch of "hello") env.sendKey(input, ch);
		input.ghostText = " world!";
		assert.deepStrictEqual(env.render()[0], "hello world!");
		assert.deepStrictEqual(env.cursor(), { row: 0, col: 5 });
		assert.strictEqual(env.buffer().attrs[6], CellAttr.Dim);

		input.ghostText = "";
		env.sendPaste(input, "123\r\n456\n789");
		assert.strictEqual(input.value, "hello123456789");
		env.render();
		assert.ok(input.scrollLeft > 0);
		assert.deepStrictEqual(env.cursor(), { row: 0, col: 11 });

		input.type = "password";
		input.value = "sec👍";
		assert.strictEqual(env.render()[0], "••••");
		assert.deepStrictEqual(env.cursor(), { row: 0, col: 4 });
		env.sendKey(input, "\x1b[97;9u");
		assert.deepStrictEqual([input.selectionStart, input.selectionEnd], [0, input.value.length]);
		env.sendKey(input, "\x03");
		env.sendKey(input, "\x18");
		assert.deepStrictEqual(env.copied, []);
		assert.strictEqual(input.value, "sec👍");
	});

	it("undoes and redoes with Ctrl+-, Ctrl+., Super+Z and Alt+Z in every key format, and not with Ctrl+Z", () => {
		setKittyProtocolActive(false);
		const env = createTestEnv(30, 4);
		for (const control of [new Input(), new TextArea()]) {
			env.document.root.replaceChildren(control);
			for (const [undo, redo] of [
				["\x1f", "\x1b[46;5u"],
				["\x1b[45;5u", "\x1b[27;5;46~"],
				["\x1b[122;9u", "\x1b[122;10u"],
				["\x1bz", "\x1bZ"],
				["\x1b[122;3u", "\x1b[122;4u"],
				["\x1b[27;3;122~", "\x1b[27;4;90~"],
			] as const) {
				control.value = "";
				env.sendKey(control, "a");
				env.sendKey(control, undo);
				assert.strictEqual(control.value, "", `undo with ${JSON.stringify(undo)}`);
				env.sendKey(control, redo);
				assert.strictEqual(control.value, "a", `redo with ${JSON.stringify(redo)}`);
			}
			env.sendKey(control, "\x1a");
			assert.strictEqual(control.value, "a");
		}
	});

	it("undoes one word at a time with the space before it, and redoes the same steps", () => {
		const env = createTestEnv(30, 4);
		const area = new TextArea();
		env.document.root.append(area);
		const type = (text: string) => {
			for (const ch of text) env.sendKey(area, ch);
		};
		const steps = (run: () => boolean) => {
			const values: string[] = [];
			while (run()) values.push(area.value);
			return values;
		};

		type("one two three");
		assert.deepStrictEqual(steps(() => area.undo()), ["one two", "one", ""]);
		assert.deepStrictEqual(steps(() => area.redo()), ["one", "one two", "one two three"]);

		area.value = "";
		type("a  b");
		assert.deepStrictEqual(steps(() => area.undo()), ["a ", "a", ""]);

		area.value = "";
		type("one two");
		env.sendPaste(area, " pasted text");
		type("x y");
		env.sendKey(area, "\r");
		type("z");
		env.sendKey(area, "\x7f");
		type("w");
		assert.deepStrictEqual(steps(() => area.undo()), [
			"one two pasted textx y\n",
			"one two pasted textx y\nz",
			"one two pasted textx y\n",
			"one two pasted textx y",
			"one two pasted textx",
			"one two pasted text",
			"one two",
			"one",
			"",
		]);

		area.value = "";
		type("one two");
		area.setSelectionRange(4, 7);
		type("2 three");
		assert.deepStrictEqual(steps(() => area.undo()), ["one 2", "one two", "one", ""]);
	});

	it("clears the undo history and sends no input event when value is assigned", () => {
		const env = createTestEnv(30, 4);
		const input = new Input();
		env.document.root.append(input);
		let inputEvents = 0;
		input.addEventListener("input", () => inputEvents++);
		for (const ch of "alpha beta") env.sendKey(input, ch);
		assert.strictEqual(inputEvents, 10);
		input.undo();
		assert.strictEqual(inputEvents, 11);

		input.value = "reset\nline";
		assert.strictEqual(input.value, "resetline");
		assert.strictEqual(inputEvents, 11);
		assert.strictEqual(input.undo(), false);
		assert.strictEqual(input.redo(), false);
	});

	it("preserves atomic paste marks across editing, movement, copy, and undo/redo", () => {
		const env = createTestEnv(40, 6);
		const area = new TextArea();
		env.document.root.append(area);
		area.focus();

		for (const ch of "Run ") env.sendKey(area, ch);
		const marker = "[paste #1 +3 lines]";
		area.setRangeText(marker, area.selectionStart, area.selectionEnd, "end");
		area.addMark({
			id: "p1",
			start: 4,
			end: 4 + marker.length,
			atomic: true,
			style: { color: rgbColor(255, 180, 0) },
			expandedText: "line A\nline B\nline C",
		});
		for (const ch of " now") env.sendKey(area, ch);

		assert.strictEqual(area.value, `Run ${marker} now`);
		assert.strictEqual(area.getExpandedValue(), "Run line A\nline B\nline C now");
		env.render();
		assert.strictEqual(env.buffer().fg[4], cellColor(rgbColor(255, 180, 0)));

		area.setSelectionRange(10, 10);
		assert.ok(area.selectionStart === 4 || area.selectionStart === 4 + marker.length);

		area.setSelectionRange(4 + marker.length, 4 + marker.length);
		env.sendKey(area, "\x1b[D");
		assert.strictEqual(area.selectionStart, 4);
		env.sendKey(area, "\x1b[C");
		assert.strictEqual(area.selectionStart, 4 + marker.length);

		env.sendKey(area, "\x1b[97;9u");
		assert.strictEqual(env.sendKey(area, "\x03"), true);
		assert.deepStrictEqual(env.copied.splice(0), ["Run line A\nline B\nline C now"]);

		area[collapseSelectionSymbol]();
		assert.strictEqual(env.sendKey(area, "\x03"), false);

		area.setSelectionRange(4 + marker.length, 4 + marker.length);
		env.sendKey(area, "\x7f");
		assert.strictEqual(area.value, "Run  now");
		assert.strictEqual(area.marks.length, 0);

		assert.strictEqual(area.undo(), true);
		assert.strictEqual(area.value, `Run ${marker} now`);
		assert.strictEqual(area.marks.length, 1);
		assert.strictEqual(area.getExpandedValue(), "Run line A\nline B\nline C now");

		assert.strictEqual(area.redo(), true);
		assert.strictEqual(area.value, "Run  now");
		assert.strictEqual(area.marks.length, 0);
	});

	it("supports Shift selection, cut, Emacs kill-ring yank/yank-pop, and non-atomic syntax marks", () => {
		const env = createTestEnv(30, 5);
		const area = new TextArea();
		env.document.root.append(area);
		area.focus();

		area.value = "one two three";
		const mark = area.addMark({ start: 0, end: 3, atomic: false, style: { bold: true } });
		assert.strictEqual(mark.atomic, false);
		env.render();
		assert.strictEqual((env.buffer().attrs[0]! & CellAttr.Bold) !== 0, true);

		area.setSelectionRange(4, 4);
		env.sendKey(area, "\x1b[1;4C");
		assert.strictEqual(area.value.slice(area.selectionStart, area.selectionEnd), "two");
		env.sendKey(area, "\x18");
		assert.deepStrictEqual(env.copied.splice(0), ["two"]);
		assert.strictEqual(area.value, "one  three");

		area.value = "alpha beta gamma";
		env.sendKey(area, "\x17");
		area.setSelectionRange(6, 6);
		env.sendKey(area, "\x17");
		area.setSelectionRange(area.value.length, area.value.length);
		env.sendKey(area, "\x19");
		assert.strictEqual(area.value, "beta alpha ");
		env.sendKey(area, "\x1by");
		assert.strictEqual(area.value, "beta gamma");
		assert.strictEqual(area.removeMark(mark.id), false);
		assert.strictEqual(area.removeMark(area.addMark({ start: 0, end: 4 })), true);
		assert.strictEqual(area.marks.length, 0);
	});

	it("draws the selected text inverse and keeps the colors under it", () => {
		const env = createTestEnv(10, 2);
		const area = new TextArea();
		const color = rgbColor(255, 180, 0);
		area.style.color = color;
		area.value = "ab\ncd";
		env.document.root.append(area);
		area.focus();
		area.setSelectionRange(1, 4);
		env.render();
		const { attrs, fg, width } = env.buffer();
		const inverse = [0, 1, 2, width, width + 1].map((cell) => (attrs[cell]! & CellAttr.Inverse) !== 0);
		assert.deepStrictEqual(inverse, [false, true, true, true, false]);
		assert.deepStrictEqual([fg[1], fg[width]], [cellColor(color), cellColor(color)]);
	});

	it("scrolls TextArea with wheel, chains overscroll, and hides off-screen caret", () => {
		const env = createTestEnv(16, 6, { copyOnSelect: true });
		const outer = new ScrollView();
		Object.assign(outer.style, { height: 6, scrollbarWidth: "none" });
		const area = new TextArea();
		Object.assign(area.style, { height: 3, scrollbarWidth: "thin" });
		area.value = Array.from({ length: 8 }, (_, i) => `row-${i} word`).join("\n");
		outer.append(
			area,
			...Array.from({ length: 8 }, (_, i) => new TextBlock(`below ${i}`)),
		);
		env.document.scrollingElement = outer;
		env.document.root.append(outer);
		area.focus();
		env.render();

		let scrollEvents = 0;
		area.addEventListener("scroll", () => scrollEvents++);

		assert.strictEqual(area.scrollTop, 5);
		assert.deepStrictEqual(env.cursor(), { row: 2, col: 10 });

		env.pointer.handle(ptr("wheel", 2, 1, { button: "none", wheelDelta: -4 }), false);
		env.render();
		assert.strictEqual(area.scrollTop, 1);
		assert.strictEqual(scrollEvents, 1);
		assert.strictEqual(env.cursor(), null);

		env.pointer.handle(ptr("wheel", 2, 1, { button: "none", wheelDelta: -5 }), false);
		assert.strictEqual(area.scrollTop, 0);
		assert.strictEqual(outer.scrollTop, 0);
		env.pointer.handle(ptr("wheel", 2, 1, { button: "none", wheelDelta: -2 }), false);
		assert.strictEqual(outer.scrollTop, 0);
		env.pointer.handle(ptr("wheel", 2, 1, { button: "none", wheelDelta: 5 }), false);
		assert.strictEqual(area.scrollTop, 5);
		env.pointer.handle(ptr("wheel", 2, 1, { button: "none", wheelDelta: 2 }), false);
		assert.strictEqual(outer.scrollTop, 2);

		outer.scrollTop = 0;
		area.scrollTop = 0;
		env.render();

		env.pointer.handle(ptr("press", 6, 0), false);
		env.pointer.handle(ptr("release", 6, 0), false);
		env.pointer.handle(ptr("press", 6, 0), false);
		env.pointer.handle(ptr("release", 6, 0), false);
		assert.strictEqual(area.value.slice(area.selectionStart, area.selectionEnd), "word");
		assert.deepStrictEqual(env.copied.splice(0), ["word"]);
	});

	it("keeps TextArea right-edge caret visible with and without right padding and scrolls Input onto straddling CJK graphemes", () => {
		const env = createTestEnv(10, 4, { showHardwareCursor: false });
		const unpadded = new TextArea();
		env.document.root.append(unpadded);
		unpadded.focus();
		for (const ch of "012345678") env.sendKey(unpadded, ch);
		env.render();
		assert.deepStrictEqual(env.cursor(), { row: 0, col: 9 });
		assert.strictEqual((env.buffer().attrs[9]! & CellAttr.Inverse) !== 0, true);

		env.sendKey(unpadded, "9");
		env.render();
		assert.deepStrictEqual(env.cursor(), { row: 1, col: 1 });
		assert.strictEqual((env.buffer().attrs[10 + 1]! & CellAttr.Inverse) !== 0, true);

		const paddedEnv = createTestEnv(12, 4, { showHardwareCursor: false });
		const padded = new TextArea();
		Object.assign(padded.style, { paddingLeft: 1, paddingRight: 1 });
		paddedEnv.document.root.append(padded);
		padded.focus();
		for (const ch of "0123456789") paddedEnv.sendKey(padded, ch);
		paddedEnv.render();
		assert.deepStrictEqual(paddedEnv.cursor(), { row: 0, col: 11 });
		assert.strictEqual((paddedEnv.buffer().attrs[11]! & CellAttr.Inverse) !== 0, true);

		const cjkEnv = createTestEnv(9, 2, { showHardwareCursor: false });
		const cjkInput = new Input();
		cjkEnv.document.root.append(cjkInput);
		cjkInput.focus();
		for (const ch of "你好世界呀") cjkEnv.sendKey(cjkInput, ch);
		cjkInput.setSelectionRange(0, 0);
		cjkEnv.render();
		assert.strictEqual(cjkInput.scrollLeft, 0);
		for (let i = 0; i < 4; i++) cjkEnv.sendKey(cjkInput, "\x1b[C");
		const row = cjkEnv.render()[0]!;
		assert.ok(row.includes("呀"));
		assert.deepStrictEqual(cjkEnv.cursor(), { row: 0, col: 6 });

		cjkInput.value = "a\x1bb\x07c";
		assert.strictEqual(cjkInput.value, "abc");
		cjkInput.setSelectionRange(Number.NaN, Number.NaN);
		assert.strictEqual(cjkInput.selectionStart, 3);
		unpadded.scrollTop = Number.NaN;
		assert.strictEqual(unpadded.scrollTop, 0);
		assert.strictEqual(Object.isFrozen(unpadded.marks), true);
	});

	it("bases forward word navigation on cursor offset after atomic marks and reveals caret after scrollbar reflow", () => {
		const env = createTestEnv(40, 4, { showHardwareCursor: false });
		const marked = new TextArea();
		marked.value = "[P] one two three";
		marked.addMark({ start: 0, end: 3, atomic: true });
		env.document.root.append(marked);
		marked.focus();
		marked.setSelectionRange(7, 7);
		env.sendKey(marked, "\x1b[1;5C");
		assert.strictEqual(marked.selectionStart, 11);
		assert.strictEqual(marked.selectionEnd, 11);
		marked.setSelectionRange(7, 7);
		env.sendKey(marked, "\x1bd");
		assert.strictEqual(marked.value, "[P] one three");

		const reflowEnv = createTestEnv(4, 10, { showHardwareCursor: false });
		const reflow = new TextArea();
		reflowEnv.document.root.append(reflow);
		reflow.focus();
		reflow.value = "a".repeat(30);
		reflowEnv.render();
		assert.notStrictEqual(reflowEnv.cursor(), null);

		reflowEnv.sendKey(reflow, "b");
		reflowEnv.render();
		assert.ok(reflow.scrollTop >= 6, `expected scrollTop >= 6 after scrollbar reflow, got ${reflow.scrollTop}`);
		assert.notStrictEqual(reflowEnv.cursor(), null);

		reflow.scrollTop = 2;
		reflowEnv.render();
		assert.strictEqual(reflow.scrollTop, 2);

		const resizeInput = new Input();
		resizeInput.style.width = 10;
		const inputEnv = createTestEnv(12, 2, { showHardwareCursor: false });
		inputEnv.document.root.append(resizeInput);
		resizeInput.focus();
		for (const ch of "abcdef") inputEnv.sendKey(resizeInput, ch);
		inputEnv.render();
		assert.strictEqual(resizeInput.scrollLeft, 0);
		assert.deepStrictEqual(inputEnv.cursor(), { row: 0, col: 6 });

		resizeInput.style.width = 4;
		inputEnv.render();
		assert.ok(resizeInput.scrollLeft > 0, `expected Input scrollLeft > 0 after shrinking width, got ${resizeInput.scrollLeft}`);
		assert.notStrictEqual(inputEnv.cursor(), null);
	});
});

describe("TextControl.createValueRange", () => {
	const EMPTY = { x: 0, y: 0, width: 0, height: 0 };

	/** A control whose text starts at column 3, row 2, with room for `width` columns of text and the caret after them. */
	function mount<T extends TextControl>(control: T, value: string, width: number, height: number) {
		const env = createTestEnv(40, 12, { showHardwareCursor: false });
		Object.assign(env.document.root.style, { paddingLeft: 2, paddingTop: 1, alignItems: "start" });
		Object.assign(control.style, { width: width + 2, height: height + 2, borderStyle: "solid", scrollbarWidth: "none" });
		control.value = value;
		env.document.root.append(control);
		control.focus();
		env.render();
		return env;
	}

	/** Where the text cursor is, as a box without width. */
	const drawnCaret = (env: ReturnType<typeof createTestEnv>) => {
		env.render();
		const cursor = env.cursor();
		assert.ok(cursor);
		return { x: cursor.col, y: cursor.row, width: 0, height: 1 };
	};

	it("gives one rect for text on one row, and one for each row where it wraps or has a newline", () => {
		const area = new TextArea();
		mount(area, "hello world again\nend", 13, 4);

		const word = area.createValueRange(1, 4);
		assert.deepStrictEqual(word.getClientRects(), [{ x: 4, y: 2, width: 3, height: 1 }]);
		assert.deepStrictEqual(word.getBoundingClientRect(), { x: 4, y: 2, width: 3, height: 1 });

		const wrapped = area.createValueRange(6, 20);
		assert.deepStrictEqual(wrapped.getClientRects(), [
			{ x: 9, y: 2, width: 6, height: 1 },
			{ x: 3, y: 3, width: 5, height: 1 },
			{ x: 3, y: 4, width: 2, height: 1 },
		]);
		assert.deepStrictEqual(wrapped.getBoundingClientRect(), { x: 3, y: 2, width: 12, height: 3 });
	});

	it("counts both columns of a wide character, and a password as the characters it shows", () => {
		const input = new Input();
		mount(input, "a汉字b", 20, 1);
		const range = input.createValueRange(1, 3);
		assert.deepStrictEqual(range.getClientRects(), [{ x: 4, y: 2, width: 4, height: 1 }]);
		input.type = "password";
		assert.deepStrictEqual(range.getClientRects(), [{ x: 4, y: 2, width: 2, height: 1 }]);
	});

	it("gives an empty range no rects, and the caret as its box", () => {
		const area = new TextArea();
		const env = mount(area, "abc", 13, 2);
		const range = area.createValueRange(2, 2);
		assert.deepStrictEqual(range.getClientRects(), []);
		assert.deepStrictEqual(range.getBoundingClientRect(), { x: 5, y: 2, width: 0, height: 1 });

		area.value = "";
		assert.deepStrictEqual(area.createValueRange(0, 0).getBoundingClientRect(), { x: 3, y: 2, width: 0, height: 1 });
		assert.deepStrictEqual(area.createValueRange(0, 0).getBoundingClientRect(), drawnCaret(env));
	});

	it("puts a range over just a newline where the newline is, without width", () => {
		const area = new TextArea();
		mount(area, "abc\n\ndef", 13, 3);
		const range = area.createValueRange(3, 4);
		assert.deepStrictEqual(range.getClientRects(), []);
		assert.deepStrictEqual(range.getBoundingClientRect(), { x: 6, y: 2, width: 0, height: 1 });
		assert.deepStrictEqual(area.createValueRange(2, 6).getClientRects(), [
			{ x: 5, y: 2, width: 1, height: 1 },
			{ x: 3, y: 4, width: 1, height: 1 },
		]);
	});

	it("still says where text is that scrolled out of the control, up, down, left and right", () => {
		const area = new TextArea();
		const env = mount(area, "r0\nr1\nr2\nr3\nr4\nr5", 10, 2);
		area.scrollTop = 2;
		env.render();
		assert.strictEqual(area.scrollTop, 2);
		assert.deepStrictEqual(area.createValueRange(0, 2).getClientRects(), [{ x: 3, y: 0, width: 2, height: 1 }]);
		assert.deepStrictEqual(area.createValueRange(16, 16).getBoundingClientRect(), { x: 4, y: 5, width: 0, height: 1 });

		const input = new Input();
		const inputEnv = mount(input, "0123456789abcdefghij", 8, 1);
		input.scrollLeft = 5;
		inputEnv.render();
		assert.strictEqual(input.scrollLeft, 5);
		assert.deepStrictEqual(input.createValueRange(0, 20).getClientRects(), [{ x: -2, y: 2, width: 20, height: 1 }]);
		assert.deepStrictEqual(input.createValueRange(2, 4).getClientRects(), [{ x: 0, y: 2, width: 2, height: 1 }]);
		assert.deepStrictEqual(input.createValueRange(20, 20).getBoundingClientRect(), {
			x: 18,
			y: 2,
			width: 0,
			height: 1,
		});
	});

	it("has no rects and a box of zeros while the control is hidden, not laid out, or not in a document", () => {
		const area = new TextArea();
		area.value = "abc";
		const range = area.createValueRange(1, 3);
		const caret = area.createValueRange(1, 1);
		const assertNowhere = () => {
			for (const each of [range, caret]) {
				assert.deepStrictEqual(each.getClientRects(), []);
				assert.deepStrictEqual(each.getBoundingClientRect(), EMPTY);
			}
		};
		assertNowhere();
		const env = createTestEnv(20, 3);
		env.document.root.append(area);
		assertNowhere();
		env.render();
		assert.deepStrictEqual(range.getClientRects(), [{ x: 1, y: 0, width: 2, height: 1 }]);
		area.hidden = true;
		assertNowhere();
		area.hidden = false;
		area.remove();
		assertNowhere();
	});

	it("makes a range that ends before its start empty, drops fractions, and throws for offsets outside the value", () => {
		const area = new TextArea();
		mount(area, "abcdef", 13, 1);
		const reversed = area.createValueRange(4, 1);
		assert.deepStrictEqual(reversed.getClientRects(), []);
		assert.deepStrictEqual(reversed.getBoundingClientRect(), { x: 7, y: 2, width: 0, height: 1 });
		assert.deepStrictEqual(area.createValueRange(1.9, 3.9).getClientRects(), [{ x: 4, y: 2, width: 2, height: 1 }]);
		assert.deepStrictEqual(area.createValueRange(-0.5, 6.5).getClientRects(), [{ x: 3, y: 2, width: 6, height: 1 }]);
		for (const [start, end] of [
			[-1, 2],
			[0, 7],
			[7, 7],
			[5, -1],
		] as const) {
			assert.throws(() => area.createValueRange(start, end), RangeError, `${start}, ${end}`);
		}
	});

	it("puts an empty range on the cell the caret is drawn on, where a line wraps and after a last newline", () => {
		for (const [value, offset, expected] of [
			["hello world again", 12, { x: 3, y: 3 }],
			["abc\n", 4, { x: 3, y: 3 }],
			["0123456789abc", 13, { x: 16, y: 2 }],
		] as const) {
			const area = new TextArea();
			const env = mount(area, value, 14, 3);
			area.setSelectionRange(offset, offset);
			const box = area.createValueRange(offset, offset).getBoundingClientRect();
			assert.deepStrictEqual(box, { ...expected, width: 0, height: 1 });
			assert.deepStrictEqual(box, drawnCaret(env));
		}

		const narrow = new TextArea();
		const env = createTestEnv(1, 3);
		narrow.style.scrollbarWidth = "none";
		narrow.value = "a";
		env.document.root.append(narrow);
		narrow.focus();
		assert.deepStrictEqual(drawnCaret(env), { x: 0, y: 0, width: 0, height: 1 });
		assert.deepStrictEqual(narrow.createValueRange(1, 1).getBoundingClientRect(), drawnCaret(env));
	});

	it("keeps its offsets when the text changes, and reads the new text and layout", () => {
		const area = new TextArea();
		const env = mount(area, "hello world", 20, 3);
		const world = area.createValueRange(6, 11);
		assert.deepStrictEqual(world.getClientRects(), [{ x: 9, y: 2, width: 5, height: 1 }]);
		area.setRangeText(">>\n", 0, 0);
		assert.deepStrictEqual(world.getClientRects(), [{ x: 6, y: 3, width: 5, height: 1 }]);
		area.value = "abcdefgh";
		assert.deepStrictEqual(world.getClientRects(), [{ x: 9, y: 2, width: 2, height: 1 }]);
		env.document.root.style.paddingLeft = 6;
		env.render();
		assert.deepStrictEqual(world.getClientRects(), [{ x: 13, y: 2, width: 2, height: 1 }]);
	});
});
