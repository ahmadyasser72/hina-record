import { isEmptyObject } from "es-toolkit";

export const isExist = <T>(it: T): it is Exclude<typeof it, undefined> =>
	it && !isEmptyObject(it);

export const nonEmpty = <T>(it: T): T | undefined =>
	isExist(it) ? it : undefined;
