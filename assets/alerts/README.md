# Warframe alert sounds

Warframe and its audio are © Digital Extremes. These optional in-page alerts use game sounds published on the [official Warframe Wiki](https://forums.warframe.com/topic/1439599-wiki-updates-bug-reporting-discord/). See the [Warframe content policy](https://www.warframe.com/en/contentpolicy). Unified Tools is an independent fan site.

| Preset | Original file | Source page |
| --- | --- | --- |
| zarium | [ZarimanSealedCacheKeyPickup.ogg](https://wiki.warframe.com/images/ZarimanSealedCacheKeyPickup.ogg?7b50f) | [Zarium Accolade](https://wiki.warframe.com/w/Zarium_Accolade) |
| cache | [StorageContainerHiddenLoopA.ogg](https://wiki.warframe.com/images/StorageContainerHiddenLoopA.ogg?8bd9f) | [Storage Container](https://wiki.warframe.com/w/Storage_Container) |
| duviri | [DuviriCollectibleFragmentLoop.ogg](https://wiki.warframe.com/images/DuviriCollectibleFragmentLoop.ogg?26164) | [Fragments/Duviri](https://wiki.warframe.com/w/Fragments/Duviri) |
| clem | [DGCRescue100Clem_en.ogg](https://wiki.warframe.com/images/DGCRescue100Clem_en.ogg?a1282) | [Clem/Quotes](https://wiki.warframe.com/w/Clem/Quotes) |
| ordis | [DInbox0460Ordis_en.ogg](https://wiki.warframe.com/images/DInbox0460Ordis_en.ogg?b6529) | [Orbiter/Quotes](https://wiki.warframe.com/w/Orbiter/Quotes) |
| wally | [DOrbiterAfterVeilTemple01430VoidEchoA_en.ogg](https://wiki.warframe.com/images/DOrbiterAfterVeilTemple01430VoidEchoA_en.ogg?380ae) | [The Man in the Wall/Quotes](https://wiki.warframe.com/w/The_Man_in_the_Wall/Quotes) |
| arbiter | [DArbFiveAfter0080Arbiters_en.ogg](https://wiki.warframe.com/images/DArbFiveAfter0080Arbiters_en.ogg?46503) | [Arbitrations/Quotes](https://wiki.warframe.com/w/Arbitrations/Quotes) |

These excerpts use mono 16-bit PCM WAV at 16 kHz. They have been trimmed, faded and level-matched. The original voice performances are in English. The build [packs the samples losslessly](../../scripts/alert-clips.mjs) once for all four trackers. The [player](../../tools/fissure-audio.js) decodes only the selected clip, synchronously, so offline and signed-in previews can start on the first tap. The checks compare every decoded sample with its source WAV. Personal uploads are separate and stay in the browser.
