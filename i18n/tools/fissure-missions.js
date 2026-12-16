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
Object.assign(window.codexMissionTerms,{
  "ko": "생포|방어|이동 방어|섬멸|발굴|감청|구출|파괴공작|첩보활동|생존|교란|탈취|암살|접전|변동성|오르픽스|연금술|보이드 범람|보이드 홍수|보이드 대격전|거울상 방어|인페스티드|커럽티드|속삭임|수확|호송",
  "tr": "Yakalama|Savunma|Mobil Savunma|İmha|Kazı|Önleme|Kurtarma|Sabotaj|Casusluk|Hayatta Kalma|Aksatma|Ele Geçirme|Suikast|Çatışma|Uçucu|Orphix|Simya|Void Kaskadı|Void Taşkını|Void Kıyameti|Ayna Savunması|Infested|Corrupted|Murmur|Hasat|Konvoy",
  "uk": "Захоплення|Оборона|Мобільна оборона|Знищення|Розкопки|Перехоплення|Порятунок|Диверсія|Шпигунство|Виживання|Зрив|Викрадення|Убивство|Сутичка|Нестабільність|Орфікс|Алхімія|Каскад Порожнечі|Повінь Порожнечі|Армагеддон Порожнечі|Дзеркальна оборона|Заражені|Зіпсовані|Шепіт|Жнива|Конвой",
  "th": "จับกุม|ป้องกัน|ป้องกันเคลื่อนที่|กวาดล้าง|ขุดค้น|สกัดกั้น|ช่วยชีวิต|ก่อวินาศกรรม|จารกรรม|เอาชีวิตรอด|ขัดขวาง|จี้ชิง|ลอบสังหาร|ปะทะ|ภารกิจ Volatile|ภารกิจ Orphix|เล่นแร่แปรธาตุ|วอยด์ถล่ม|วอยด์ท่วม|มหันตภัยวอยด์|ป้องกันกระจก|Infested|Corrupted|The Murmur|เก็บเกี่ยว|ขบวนคุ้มกัน",
  "zh-Hant": "捕獲|防禦|移動防禦|殲滅|挖掘|攔截|救援|破壞|間諜|生存|中斷|劫持|刺殺|遭遇戰|爆發|奧影母艇|煉金術|虛空洪流|虛空覆湧|虛空決戰|鏡像防禦|Infested|墮落者|低語者|收穫|護送"
});
