import type { Picture } from "@sveltejs/enhanced-img";
import type { Component } from "svelte";
import type { SVGAttributes } from "svelte/elements";

import band_1_logo from "./assets/band-logo-001.png?enhanced";
import band_2_logo from "./assets/band-logo-002.png?enhanced";
import band_3_logo from "./assets/band-logo-003.png?enhanced";
import band_4_logo from "./assets/band-logo-004.png?enhanced";
import band_5_logo from "./assets/band-logo-005.png?enhanced";
import band_18_logo from "./assets/band-logo-018.png?enhanced";
import band_21_logo from "./assets/band-logo-021.png?enhanced";
import band_45_logo from "./assets/band-logo-045.png?enhanced";
import band_1 from "./assets/res-icon-band_1.svg?component";
import band_2 from "./assets/res-icon-band_2.svg?component";
import band_3 from "./assets/res-icon-band_3.svg?component";
import band_4 from "./assets/res-icon-band_4.svg?component";
import band_5 from "./assets/res-icon-band_5.svg?component";
import band_18 from "./assets/res-icon-band_18.svg?component";
import band_21 from "./assets/res-icon-band_21.svg?component";
import band_45 from "./assets/res-icon-band_45.svg?component";
import character_1 from "./assets/res-icon-chara_icon_1.png?enhanced";
import character_2 from "./assets/res-icon-chara_icon_2.png?enhanced";
import character_3 from "./assets/res-icon-chara_icon_3.png?enhanced";
import character_4 from "./assets/res-icon-chara_icon_4.png?enhanced";
import character_5 from "./assets/res-icon-chara_icon_5.png?enhanced";
import character_6 from "./assets/res-icon-chara_icon_6.png?enhanced";
import character_7 from "./assets/res-icon-chara_icon_7.png?enhanced";
import character_8 from "./assets/res-icon-chara_icon_8.png?enhanced";
import character_9 from "./assets/res-icon-chara_icon_9.png?enhanced";
import character_10 from "./assets/res-icon-chara_icon_10.png?enhanced";
import character_11 from "./assets/res-icon-chara_icon_11.png?enhanced";
import character_12 from "./assets/res-icon-chara_icon_12.png?enhanced";
import character_13 from "./assets/res-icon-chara_icon_13.png?enhanced";
import character_14 from "./assets/res-icon-chara_icon_14.png?enhanced";
import character_15 from "./assets/res-icon-chara_icon_15.png?enhanced";
import character_16 from "./assets/res-icon-chara_icon_16.png?enhanced";
import character_17 from "./assets/res-icon-chara_icon_17.png?enhanced";
import character_18 from "./assets/res-icon-chara_icon_18.png?enhanced";
import character_19 from "./assets/res-icon-chara_icon_19.png?enhanced";
import character_20 from "./assets/res-icon-chara_icon_20.png?enhanced";
import character_21 from "./assets/res-icon-chara_icon_21.png?enhanced";
import character_22 from "./assets/res-icon-chara_icon_22.png?enhanced";
import character_23 from "./assets/res-icon-chara_icon_23.png?enhanced";
import character_24 from "./assets/res-icon-chara_icon_24.png?enhanced";
import character_25 from "./assets/res-icon-chara_icon_25.png?enhanced";
import character_26 from "./assets/res-icon-chara_icon_26.png?enhanced";
import character_27 from "./assets/res-icon-chara_icon_27.png?enhanced";
import character_28 from "./assets/res-icon-chara_icon_28.png?enhanced";
import character_29 from "./assets/res-icon-chara_icon_29.png?enhanced";
import character_30 from "./assets/res-icon-chara_icon_30.png?enhanced";
import character_31 from "./assets/res-icon-chara_icon_31.png?enhanced";
import character_32 from "./assets/res-icon-chara_icon_32.png?enhanced";
import character_33 from "./assets/res-icon-chara_icon_33.png?enhanced";
import character_34 from "./assets/res-icon-chara_icon_34.png?enhanced";
import character_35 from "./assets/res-icon-chara_icon_35.png?enhanced";
import character_36 from "./assets/res-icon-chara_icon_36.png?enhanced";
import character_37 from "./assets/res-icon-chara_icon_37.png?enhanced";
import character_38 from "./assets/res-icon-chara_icon_38.png?enhanced";
import character_39 from "./assets/res-icon-chara_icon_39.png?enhanced";
import character_40 from "./assets/res-icon-chara_icon_40.png?enhanced";
import attribute_cool from "./assets/res-icon-cool.svg?component";
import attribute_happy from "./assets/res-icon-happy.svg?component";
import limit_break from "./assets/res-icon-master.svg?component";
import attribute_powerful from "./assets/res-icon-powerful.svg?component";
import attribute_pure from "./assets/res-icon-pure.svg?component";
import star from "./assets/res-icon-star.png?enhanced";
import star_trained from "./assets/res-icon-star_trained.png?enhanced";
import card_frame_2 from "./assets/res-image-card-2.png?enhanced";
import card_frame_3 from "./assets/res-image-card-3.png?enhanced";
import card_frame_4 from "./assets/res-image-card-4.png?enhanced";
import card_frame_5 from "./assets/res-image-card-5.png?enhanced";
import stage_challenge_169 from "./assets/stage_challenge_169.png?enhanced";
import stage_challenge_170 from "./assets/stage_challenge_170.png?enhanced";

export const bands = {
	1: { icon: band_1, logo: band_1_logo },
	2: { icon: band_2, logo: band_2_logo },
	3: { icon: band_3, logo: band_3_logo },
	4: { icon: band_4, logo: band_4_logo },
	5: { icon: band_5, logo: band_5_logo },
	18: { icon: band_18, logo: band_18_logo },
	21: { icon: band_21, logo: band_21_logo },
	45: { icon: band_45, logo: band_45_logo },
} as Record<
	number,
	{ icon: Component<SVGAttributes<SVGSVGElement>>; logo: Picture }
>;

export const stageChallenges = {
	1: band_1_logo,
	2: band_2_logo,
	3: band_3_logo,
	4: band_4_logo,
	5: band_5_logo,
	6: band_21_logo,
	7: band_18_logo,
	169: stage_challenge_169,
	170: stage_challenge_170,
} as Record<number, Picture>;

export const characters = {
	1: { icon: character_1 },
	2: { icon: character_2 },
	3: { icon: character_3 },
	4: { icon: character_4 },
	5: { icon: character_5 },
	6: { icon: character_6 },
	7: { icon: character_7 },
	8: { icon: character_8 },
	9: { icon: character_9 },
	10: { icon: character_10 },
	11: { icon: character_11 },
	12: { icon: character_12 },
	13: { icon: character_13 },
	14: { icon: character_14 },
	15: { icon: character_15 },
	16: { icon: character_16 },
	17: { icon: character_17 },
	18: { icon: character_18 },
	19: { icon: character_19 },
	20: { icon: character_20 },
	21: { icon: character_21 },
	22: { icon: character_22 },
	23: { icon: character_23 },
	24: { icon: character_24 },
	25: { icon: character_25 },
	26: { icon: character_26 },
	27: { icon: character_27 },
	28: { icon: character_28 },
	29: { icon: character_29 },
	30: { icon: character_30 },
	31: { icon: character_31 },
	32: { icon: character_32 },
	33: { icon: character_33 },
	34: { icon: character_34 },
	35: { icon: character_35 },
	36: { icon: character_36 },
	37: { icon: character_37 },
	38: { icon: character_38 },
	39: { icon: character_39 },
	40: { icon: character_40 },
} as Record<number, { icon: Picture }>;

export const attributes = {
	cool: attribute_cool,
	happy: attribute_happy,
	pure: attribute_pure,
	powerful: attribute_powerful,
} as Record<string, Component<SVGAttributes<SVGSVGElement>>>;

export const frames = {
	2: card_frame_2,
	3: card_frame_3,
	4: card_frame_4,
	5: card_frame_5,
} as Record<number, Picture>;

export const stars = {
	default: star,
	trained: star_trained,
} as Record<string, Picture>;

export { limit_break as limitBreak };
