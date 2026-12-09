// Loaded only with the tracker. Unknown names retain the source spelling.
window.codexMissionTerms={
  "en": "Capture|Defense|Mobile Defense|Extermination|Excavation|Interception|Rescue|Sabotage|Spy|Survival|Disruption|Hijack|Assassination|Skirmish|Volatile|Orphix|Alchemy|Void Cascade|Void Flood|Void Armageddon|Mirror Defense|Infested|Corrupted|The Murmur",
  "es": "Captura|Defensa|Defensa móvil|Exterminio|Excavación|Interceptación|Rescate|Sabotaje|Espionaje|Supervivencia|Interrupción|Secuestro|Asesinato|Escaramuza|Volátil|Orphix|Alquimia|Cascada del Vacío|Inundación del Vacío|Armagedón del Vacío|Defensa reflectante|Infestados|Corruptos|El Murmullo",
  "pt": "Captura|Defesa|Defesa Móvel|Extermínio|Escavação|Interceptação|Resgate|Sabotagem|Espionagem|Sobrevivência|Disrupção|Sequestro|Assassinato|Escaramuça|Volátil|Orphix|Alquimia|Cascata do Void|Inundação do Void|Armagedom do Void|Defesa Espelhada|Infestados|Corrompidos|O Murmúrio",
  "fr": "Capture|Défense|Défense mobile|Extermination|Excavation|Interception|Sauvetage|Sabotage|Espionnage|Survie|Perturbation|Détournement|Assassinat|Escarmouche|Volatile|Orphix|Alchimie|Cascade du Néant|Déluge du Néant|Armageddon du Néant|Défense miroir|Infestés|Corrompus|Le Murmure",
  "de": "Gefangennahme|Verteidigung|Mobile Verteidigung|Auslöschung|Ausgrabung|Abfangen|Rettung|Sabotage|Spionage|Überleben|Störung|Überfall|Attentat|Gefecht|Flüchtig|Orphix|Alchemie|Void-Kaskade|Void-Flut|Void-Armageddon|Spiegelverteidigung|Befallene|Korrumpierte|Das Raunen",
  "it": "Cattura|Difesa|Difesa Mobile|Sterminio|Scavo|Intercettazione|Salvataggio|Sabotaggio|Spionaggio|Sopravvivenza|Disturbo|Dirottamento|Assassinio|Schermaglia|Volatile|Orphix|Alchimia|Cascata Void|Inondazione Void|Armageddon Void|Difesa Speculare|Infested|Corrotti|Il Sussurro",
  "pl": "Pojmanie|Obrona|Mobilna Obrona|Eksterminacja|Wydobycie|Przechwycenie|Ratunek|Sabotaż|Szpiegostwo|Przetrwanie|Zakłócenia|Porwanie|Zabójstwo|Potyczka|Destabilizacja|Orphix|Alchemia|Kaskada Pustki|Powódź Pustki|Armagedon Pustki|Lustrzana Obrona|Zarażeni|Spaczeni|Szept",
  "ru": "Захват|Оборона|Мобильная оборона|Зачистка|Раскопки|Перехват|Спасение|Диверсия|Шпионаж|Выживание|Сбой|Угон|Убийство|Стычка|Нестабильность|Орфикс|Алхимия|Каскад Бездны|Потоп Бездны|Армагеддон Бездны|Зеркальная оборона|Заражённые|Порабощённые|Шёпот",
  "zh": "捕获|防御|移动防御|歼灭|挖掘|拦截|救援|破坏|间谍|生存|中断|劫持|刺杀|前哨战|爆发|奥影母艇|炼金术|虚空洪流|虚空覆涌|虚空决战|镜像防御|感染者|堕落者|低语者",
  "ja": "確保|防衛|機動防衛|掃滅|発掘|傍受|救出|妨害|潜入|耐久|分裂|ハイジャック|抹殺|小戦|揮発|オルフィクス|錬金術|Voidカスケード|Voidフラッド|Voidアルマゲドン|ミラー防衛|感染体|コラプト|ササヤキ",
  "ar": "أسر|دفاع|دفاع متنقل|إبادة|تنقيب|اعتراض|إنقاذ|تخريب|تجسس|بقاء|تعطيل|اختطاف|اغتيال|مناوشة|تفاعل متفجر|أورفيكس|خيمياء|شلال الفويد|فيضان الفويد|هرمجدون الفويد|دفاع المرآة|المصابون|الفاسدون|الهمس"
};
for(const [lang,terms] of Object.entries({
  en:'Harvest|Convoy',es:'Cosecha|Convoy',pt:'Colheita|Comboio',fr:'Récolte|Convoi',
  de:'Ernte|Konvoi',it:'Raccolta|Convoglio',pl:'Żniwa|Konwój',ru:'Жатва|Конвой',
  ja:'収穫|輸送隊',zh:'收获|护送',ar:'الحصاد|القافلة'
}))window.codexMissionTerms[lang]+='|'+terms;
