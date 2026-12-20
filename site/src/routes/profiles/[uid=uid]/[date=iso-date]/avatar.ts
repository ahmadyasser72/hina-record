import { GbpBandByCharacter, GbpCharacter } from "@hina-record/shared/db/types";
import type { UserProfileSituation } from "@hina-record/shared/gbp/gen/profile_pb";
import type { MasterCharacterSituation } from "@hina-record/shared/gbp/gen/suite_master_pb";

export const getAvatar = (
	userProfileSituation?: UserProfileSituation,
	situations?: Record<`$.entries.${number}`, [MasterCharacterSituation]> | null,
) => {
	if (!userProfileSituation?.situationId) return;

	const { situationId, illust } = userProfileSituation;
	const [situation] = situations![`$.entries.${situationId}`];
	return {
		$typeName: "TrackerProfileAvatar" as const,
		situationId,
		illust,
		characterId: situation.characterId,
		bandId: GbpBandByCharacter[situation.characterId as GbpCharacter],
		rarity: situation.rarity,
		attribute: situation.attribute,
		prefix: situation.prefix,
		resourceSetName: situation.resourceSetName,
	};
};
