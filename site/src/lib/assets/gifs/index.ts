import ako1 from "#lib/assets/gifs/ako-udagawa-rinko-shirokane.webp";
import aya1 from "#lib/assets/gifs/aya-maruyama-aya.webp";
import aya2 from "#lib/assets/gifs/aya-maruyama-bang-dream.webp";
import nanami from "#lib/assets/gifs/bandori-morfonica.webp";
import tsukushi from "#lib/assets/gifs/futaba-tsukushi.webp";
import hina1 from "#lib/assets/gifs/hina-hikawa-french-fries.webp";
import ako2 from "#lib/assets/gifs/ruirins-garupa-pico.webp";
import sayo from "#lib/assets/gifs/sayo-hikawa-sayo.webp";
import hina2 from "#lib/assets/gifs/邦多利-bandori.webp";

export const errors = [ako1, aya2, hina2];
export const loader = [aya1, nanami, tsukushi, hina1, ako2, sayo];

const now = () => {
	const date = Temporal.Now.zonedDateTimeISO("UTC");
	return date.dayOfYear + date.hour;
};

export const daily = {
	get errors() {
		return errors[now() % errors.length];
	},
	get loader() {
		return loader[now() % loader.length];
	},
};

export { ako1, ako2, aya1, aya2, hina1, hina2, nanami, tsukushi, sayo };
