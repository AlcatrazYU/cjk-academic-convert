// Han characters: the only characters the converter ever changes.

const HAN = /\p{Script=Han}/u;

export function isHan(char: string): boolean {
	return HAN.test(char);
}

// Number of Han characters (code points) in text.slice(from, to).
export function countHan(text: string, from = 0, to = text.length): number {
	let count = 0;
	for (const char of text.slice(from, to)) if (HAN.test(char)) count++;
	return count;
}
