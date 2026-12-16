// Only the calculator renders controls. The same channel works in the isolated account frame.
(()=>{
  const labels={
  "ko": "사이트를 닫아도 알림 받기|Unified Tools를 닫아도 이 기기로 즐겨찾기 알림을 보냅니다. 알림 필터와 비공개 푸시 구독 정보가 알림 서비스에 공유됩니다.|이 기기에서 켜기|이 추적기에서 끄기|모든 푸시 알림 끄기|테스트를 전송했습니다. 알림을 확인하세요.|전송이 제한되었습니다. 나중에 다시 시도하세요.|iPhone 또는 iPad에서는 홈 화면에서 여세요. 이 브라우저는 푸시를 지원하지 않을 수 있습니다.|이 기기의 다른 프로필에서 푸시를 사용 중입니다. 전환하기 전에 기존 푸시를 중단하세요.|푸시 알림 해제를 완료하려면 다시 연결하세요.|알림을 받으려면 즐겨찾기를 추가하세요.|켜짐",
  "tr": "Site kapalıyken uyarılar|Unified Tools kapalıyken bile favorilerinizle ilgili uyarıları bu cihaza gönderin. Uyarı filtreleriniz ve size özel anlık bildirim aboneliğiniz uyarı hizmetiyle paylaşılır.|Bu cihazda etkinleştir|Bu takip aracı için kapat|Tüm anlık bildirimleri durdur|Test gönderildi. Bildirimlerinizi kontrol edin.|Bildirim gönderimi sınırlı. Daha sonra tekrar deneyin.|iPhone veya iPad’de ana ekrandan açın. Bu tarayıcı anlık bildirimleri desteklemeyebilir.|Bu cihazda başka bir profil anlık bildirim alıyor. Profil değiştirmeden önce bildirimleri durdurun.|Anlık bildirimleri kapatmayı tamamlamak için yeniden bağlanın.|Uyarı almak için bir favori ekleyin.|Açık",
  "uk": "Сповіщення після закриття|Отримуйте сповіщення про обране на цьому пристрої, навіть коли Unified Tools закрито. Служба сповіщень отримає фільтри й дані приватної підписки на пуш-сповіщення.|Увімкнути на цьому пристрої|Вимкнути для цього розкладу|Вимкнути всі пуш-сповіщення|Тест надіслано. Перевірте сповіщення.|Доставку обмежено. Спробуйте пізніше.|На iPhone або iPad відкрийте з початкового екрана. Цей браузер може не підтримувати пуш-сповіщення.|Інший профіль використовує пуш-сповіщення на цьому пристрої. Вимкніть їх перед переходом.|Відновіть з’єднання, щоб завершити вимкнення пуш-сповіщень.|Додайте щось до обраного, щоб отримувати сповіщення.|Увімкнено",
  "th": "แจ้งเตือนเมื่อปิดเว็บ|ส่งการแจ้งเตือนรายการโปรดมายังอุปกรณ์นี้แม้ปิด Unified Tools การเปิดใช้จะแชร์ตัวกรองการแจ้งเตือนและข้อมูลการสมัครรับพุชส่วนตัวกับบริการแจ้งเตือน|เปิดใช้บนอุปกรณ์นี้|ปิดสำหรับตัวติดตามนี้|หยุดการแจ้งเตือนแบบพุชทั้งหมด|ส่งการทดสอบแล้ว ตรวจสอบการแจ้งเตือนของคุณ|มีข้อจำกัดในการส่ง ลองใหม่ภายหลัง|หากใช้ iPhone หรือ iPad ให้เปิดจากหน้าจอโฮม เบราว์เซอร์นี้อาจไม่รองรับพุช|โปรไฟล์อื่นใช้พุชบนอุปกรณ์นี้อยู่ โปรดหยุดก่อนสลับโปรไฟล์|เชื่อมต่ออีกครั้งเพื่อปิดพุชให้เสร็จ|เพิ่มรายการโปรดเพื่อรับการแจ้งเตือน|เปิด",
  "zh-Hant": "關閉網站後仍接收提醒|即使關閉 Unified Tools，這部裝置仍可收到收藏提醒。提醒服務會收到篩選條件及私人推播訂閱資訊。|在這部裝置上啟用|停用此追蹤工具的提醒|停止全部推播|測試已傳送，請查看通知。|傳送受到限制，請稍後重試。|在 iPhone 或 iPad 上請從主畫面開啟。此瀏覽器可能不支援推播。|這部裝置上有其他設定檔正在使用推播。請先停用再切換。|重新連網以完成停用。|加入收藏即可收到提醒。|已啟用",

    en:'Alerts while closed|Send alerts for your favorites to this device even when Unified Tools is closed. This shares alert filters and a private push subscription with the alert service.|Enable on this device|Disable for this tracker|Stop all push alerts|Test sent. Check your notifications.|Delivery is limited. Try again later.|Open from the Home Screen on iPhone or iPad. This browser may not support push.|Another profile uses push on this device. Stop it before switching.|Reconnect to finish turning off push.|Add a favorite to receive alerts.|On',
    es:'Alertas con la web cerrada|Recibe avisos de tus favoritos aunque cierres Unified Tools. Se comparten filtros y una suscripción privada con el servicio.|Activar en este dispositivo|Desactivar para este rastreador|Detener todas las alertas push|Prueba enviada. Revisa tus notificaciones.|La entrega está limitada. Inténtalo más tarde.|En iPhone o iPad abre desde la pantalla de inicio. Este navegador podría no admitir push.|Otro perfil usa push. Desactívalo para cambiar.|Reconéctate para desactivar push.|Añade algo a favoritos para recibir avisos.|Activo',
    pt:'Alertas com o site fechado|Receba avisos dos favoritos mesmo com o site fechado. Os filtros e uma assinatura privada são enviados ao serviço.|Ativar neste dispositivo|Desativar neste rastreador|Parar todos os alertas push|Teste enviado. Confira as notificações.|O envio está limitado. Tente novamente mais tarde.|No iPhone ou iPad, abra pela tela inicial. O navegador pode não aceitar push.|Outro perfil usa push. Desative antes de trocar.|Reconecte para terminar de desativar.|Adicione um favorito para receber alertas.|Ativo',
    fr:'Alertes site fermé|Recevez les alertes de vos favoris même après fermeture. Le service reçoit vos filtres et un abonnement privé.|Activer sur cet appareil|Désactiver pour ce suivi|Arrêter toutes les alertes push|Test envoyé. Consultez vos notifications.|Les envois sont limités. Réessayez plus tard.|Sur iPhone ou iPad, ouvrez depuis l’écran d’accueil. Ce navigateur peut ne pas gérer les notifications push.|Un autre profil utilise le push. Désactivez-le avant de changer.|Reconnectez-vous pour terminer la désactivation.|Ajoutez un favori pour recevoir des alertes.|Actif',
    ru:'Оповещения при закрытом сайте|Получайте уведомления об избранном даже при закрытом сайте. Сервис получит фильтры и приватную подписку.|Включить на этом устройстве|Отключить для этого трекера|Отключить все push-уведомления|Тест отправлен. Проверьте уведомления.|Отправка ограничена. Повторите позже.|На iPhone и iPad откройте с экрана «Домой». Браузер может не поддерживать push.|Push включён в другом профиле. Сначала отключите его.|Подключитесь к сети для отключения.|Добавьте что-нибудь в избранное для оповещений.|Вкл.',
    de:'Hinweise bei geschlossener Seite|Erhalte Hinweise zu Favoriten auch bei geschlossener Seite. Der Dienst erhält deine Filter und ein privates Push-Abo.|Auf diesem Gerät aktivieren|Für diesen Tracker deaktivieren|Alle Push-Hinweise beenden|Test gesendet. Prüfe die Mitteilungen.|Die Zustellung ist begrenzt. Versuche es später erneut.|Auf iPhone oder iPad vom Home-Bildschirm öffnen. Dieser Browser unterstützt Push eventuell nicht.|Ein anderes Profil nutzt Push. Vor dem Wechsel deaktivieren.|Zum Abschalten erneut verbinden.|Markiere einen Favoriten, um Hinweise zu erhalten.|Aktiv',
    it:'Avvisi a sito chiuso|Ricevi avvisi per i preferiti anche a sito chiuso. Il servizio riceve i filtri e una sottoscrizione privata.|Attiva su questo dispositivo|Disattiva per questo tracker|Ferma tutti gli avvisi push|Test inviato. Controlla le notifiche.|Gli invii sono limitati. Riprova più tardi.|Su iPhone o iPad apri dalla schermata Home. Il browser potrebbe non supportare il push.|Un altro profilo usa il push. Disattivalo prima di cambiare.|Riconnettiti per completare la disattivazione.|Aggiungi un preferito per gli avvisi.|Attivo',
    pl:'Alerty po zamknięciu strony|Otrzymuj alerty o ulubionych po zamknięciu strony. Usługa otrzyma filtry i prywatną subskrypcję.|Włącz na tym urządzeniu|Wyłącz dla tego narzędzia|Wyłącz wszystkie alerty push|Wysłano test. Sprawdź powiadomienia.|Wysyłanie jest ograniczone. Spróbuj ponownie później.|Na iPhonie i iPadzie otwórz z ekranu początkowego. Ta przeglądarka może nie obsługiwać push.|Inny profil używa push. Wyłącz je przed zmianą.|Połącz się z siecią, aby dokończyć wyłączanie.|Dodaj do ulubionych, aby otrzymywać alerty.|Wł.',
    zh:'关闭网站后仍接收提醒|关闭网站后也能收到收藏提醒。提醒服务将收到筛选条件和专属推送订阅。|在此设备启用|对此工具停用|停止全部推送|测试已发送，请查看通知。|发送受到限制，请稍后重试。|在 iPhone 或 iPad 上请从主屏幕打开。此浏览器可能不支持推送。|其他配置正在使用推送，请先停用。|重新联网以完成停用。|添加收藏即可收到提醒。|已启用',
    ja:'サイトを閉じた後も通知|サイトを閉じてもお気に入りの通知を受け取れます。通知条件と専用の購読情報をサービスに送信します。|この端末で有効にする|このツールで無効にする|すべてのプッシュ通知を停止|テストを送信しました。通知を確認してください。|送信が制限されています。後でもう一度お試しください。|iPhone・iPadではホーム画面から開いてください。このブラウザは非対応の可能性があります。|別のプロフィールが使用中です。切り替える前に停止してください。|接続後に停止を完了します。|お気に入りに登録すると通知されます。|有効',
    ar:'تنبيهات بعد إغلاق الموقع|تلقّ تنبيهات المفضلة حتى بعد إغلاق الموقع. ستتلقى الخدمة عوامل التصفية واشتراكًا خاصًا بالإشعارات.|تفعيل على هذا الجهاز|إيقاف لهذا المتتبع|إيقاف كل الإشعارات الفورية|تم إرسال الاختبار. تحقق من الإشعارات.|الإرسال محدود. أعد المحاولة لاحقًا.|على iPhone وiPad افتح من الشاشة الرئيسية. قد لا يدعم المتصفح الإشعارات الفورية.|ملف آخر يستخدم الإشعارات. أوقفها قبل التبديل.|أعد الاتصال لإكمال الإيقاف.|أضف إلى المفضلة لتلقي التنبيهات.|مفعّل'
  };
  const accountSyncHint={
  "ko": "다른 기기에서 즐겨찾기를 변경했다면 이 기기에서 Unified Tools를 다시 열어 알림을 갱신하세요.",
  "tr": "Favorilerinizi başka bir cihazda değiştirirseniz bu cihazın uyarılarını güncellemek için Unified Tools’u burada yeniden açın.",
  "uk": "Якщо зміните обране на іншому пристрої, знову відкрийте Unified Tools на цьому, щоб оновити сповіщення.",
  "th": "หากเปลี่ยนรายการโปรดบนอุปกรณ์อื่น ให้เปิด Unified Tools อีกครั้งบนอุปกรณ์นี้เพื่ออัปเดตการแจ้งเตือน",
  "zh-Hant": "如果在其他裝置上變更了收藏，請在這部裝置上重新開啟 Unified Tools 以更新提醒。",

    en:'If you change favorites on another device, reopen Unified Tools on this device to update its alerts.',
    es:'Si cambias tus favoritos en otro dispositivo, vuelve a abrir Unified Tools en este dispositivo para actualizar sus alertas.',
    pt:'Se alterar os favoritos em outro dispositivo, abra o Unified Tools novamente neste dispositivo para atualizar os alertas.',
    fr:'Si vous modifiez vos favoris sur un autre appareil, rouvrez Unified Tools sur cet appareil pour actualiser ses alertes.',
    ru:'Если вы изменили избранное на другом устройстве, снова откройте Unified Tools на этом устройстве, чтобы обновить его оповещения.',
    de:'Wenn du Favoriten auf einem anderen Gerät änderst, öffne Unified Tools auf diesem Gerät erneut, um die Hinweise zu aktualisieren.',
    it:'Se modifichi i preferiti su un altro dispositivo, riapri Unified Tools su questo dispositivo per aggiornare gli avvisi.',
    pl:'Jeśli zmienisz ulubione na innym urządzeniu, ponownie otwórz Unified Tools na tym urządzeniu, aby zaktualizować alerty.',
    zh:'如果在其他设备上更改了收藏，请在本设备上重新打开 Unified Tools 以更新提醒。',
    ja:'別の端末でお気に入りを変更した場合は、この端末で Unified Tools を開き直して通知を更新してください。',
    ar:'إذا غيّرت المفضلة على جهاز آخر، فأعِد فتح Unified Tools على هذا الجهاز لتحديث تنبيهاته.'
  };
  const mobileLabels={
  "ko": "모바일 알림 설정|iPhone 또는 iPad에서는 공유 → 홈 화면에 추가 → 웹 앱으로 열기(표시되는 경우)를 선택하세요. 해당 아이콘으로 Unified Tools를 실행하세요.|Android에서는 브라우저 메뉴에서 앱을 설치하거나 홈 화면에 추가한 다음 여세요.|알림을 켜고 권한을 허용하세요. 휴대전화 설정에서 잠금 화면 알림과 사운드를 사용할 수 있다면 허용하세요. 집중 모드, 무음 모드 및 음량을 확인하세요. 백그라운드 알림음은 휴대전화에서 결정합니다.|잠금 화면 테스트(15초)|테스트를 예약했습니다. 지금 휴대전화를 잠그세요. 15초 후 전송을 시도하며, 수신이 보장되지는 않습니다.",
  "tr": "Mobil uyarı kurulumu|iPhone veya iPad’de Paylaş → Ana Ekrana Ekle → Web Uygulaması Olarak Aç (varsa) seçeneklerini kullanın. Unified Tools’u eklenen simgeden açın.|Android’de tarayıcı menüsünden uygulamayı yükleyin veya ana ekrana ekleyin. Ardından uygulamayı açın.|Uyarıları açın ve bildirimlere izin verin. Telefon ayarlarından kilit ekranı bildirimlerini ve varsa sesleri etkinleştirin. Odak, sessiz mod ve ses düzeyini kontrol edin. Arka plandaki bildirim sesini telefon seçer.|Kilit ekranı testi (15 sn)|Test sıraya alındı. Telefonunuzu şimdi kilitleyin. 15 saniye sonra gönderim denenecek, ancak teslimat garanti edilmez.",
  "uk": "Налаштування сповіщень на телефоні|На iPhone або iPad виберіть «Поширити» → «На початковий екран» → «Відкривати як вебпрограму» (за наявності). Запустіть Unified Tools із цієї піктограми.|На Android установіть застосунок або додайте його на головний екран через меню браузера, а потім відкрийте.|Увімкніть і дозвольте сповіщення. У налаштуваннях телефона дозвольте сповіщення на замкненому екрані та звуки, якщо доступно. Перевірте зосередження, беззвучний режим і гучність. Фоновий звук вибирає телефон.|Тест на замкненому екрані (15 с)|Тест у черзі. Зараз заблокуйте телефон. Спроба доставки відбудеться через 15 секунд, але доставка не гарантована.",
  "th": "ตั้งค่าการแจ้งเตือนบนมือถือ|บน iPhone หรือ iPad ให้เลือกแชร์ → เพิ่มไปยังหน้าจอโฮม → เปิดเป็นเว็บแอป (ถ้ามีให้เลือก) แล้วเปิด Unified Tools จากไอคอนนั้น|บน Android ให้ติดตั้งแอปหรือเพิ่มลงในหน้าจอหลักจากเมนูเบราว์เซอร์ แล้วเปิดแอป|เปิดใช้และอนุญาตการแจ้งเตือน ในการตั้งค่าโทรศัพท์ให้เปิดการแจ้งเตือนบนหน้าจอล็อกและเสียงหากทำได้ ตรวจสอบโหมดโฟกัส โหมดปิดเสียง และระดับเสียง โทรศัพท์เป็นผู้เลือกเสียงเมื่อแอปทำงานเบื้องหลัง|ทดสอบหน้าจอล็อก (15 วินาที)|เข้าคิวทดสอบแล้ว ล็อกโทรศัพท์ได้เลย ระบบจะพยายามส่งหลังผ่านไป 15 วินาที",
  "zh-Hant": "行動裝置提醒設定|iPhone 或 iPad：選擇「分享」→「加入主畫面」→「以網頁 App 打開」（如有此選項）。從主畫面圖示開啟 Unified Tools。|Android：從瀏覽器選單選擇「安裝應用程式」或「加到主畫面」，再開啟網站。|啟用提醒並允許通知。在手機設定中允許鎖定畫面通知和音效（如有此選項）。檢查專注模式、靜音和音量。背景通知音效由手機決定。|鎖定畫面測試（15 秒）|測試已排入佇列。請鎖定螢幕，系統會在 15 秒後嘗試傳送通知。",

    en:'Mobile alert setup|iPhone or iPad: use Share → Add to Home Screen → Open as Web App (if offered). Launch Unified Tools from that icon.|Android: use the browser menu to install the app or add it to your Home Screen, then open it.|Enable alerts and allow notifications. In phone settings, allow lock-screen alerts and Sounds if available. Check Focus, silent mode and volume. The phone chooses the background sound.|Lock-screen test (15 s)|Test queued. Lock your phone now; delivery is best effort after 15 seconds.',
    es:'Configurar alertas móviles|iPhone o iPad: Compartir → Añadir a pantalla de inicio → Abrir como app web (si aparece). Abre Unified Tools desde el icono.|Android: instala la app o añádela a la pantalla de inicio desde el menú del navegador y ábrela.|Activa las alertas y permite las notificaciones. En Ajustes, permite avisos en pantalla bloqueada y sonidos si están disponibles. Comprueba Concentración, silencio y volumen. El teléfono elige el sonido.|Prueba con pantalla bloqueada (15 s)|Prueba programada. Bloquea el teléfono; se intentará entregar después de 15 segundos.',
    pt:'Configurar alertas móveis|iPhone ou iPad: Compartilhar → Adicionar à Tela de Início → Abrir como app web (se disponível). Abra Unified Tools pelo ícone.|Android: instale o app ou adicione à tela inicial pelo menu do navegador e abra-o.|Ative os alertas e permita notificações. Nos ajustes, permita alertas na tela bloqueada e sons se disponíveis. Verifique Foco, modo silencioso e volume. O telefone escolhe o som.|Teste com tela bloqueada (15 s)|Teste agendado. Bloqueie o telefone; a entrega será tentada após 15 segundos.',
    fr:'Configurer les alertes mobiles|iPhone ou iPad : Partager → Sur l’écran d’accueil → Ouvrir comme app web (si proposé). Ouvrez Unified Tools via l’icône.|Android : installez l’app ou ajoutez-la à l’écran d’accueil via le menu du navigateur, puis ouvrez-la.|Activez les alertes et autorisez les notifications. Dans Réglages, autorisez l’écran verrouillé et les sons si disponibles. Vérifiez Concentration, mode silencieux et volume. Le téléphone choisit le son.|Test écran verrouillé (15 s)|Test programmé. Verrouillez votre téléphone ; envoi prévu après 15 secondes.',
    ru:'Настройка мобильных оповещений|iPhone или iPad: Поделиться → На экран «Домой» → Открыть как веб-приложение (если доступно). Откройте Unified Tools с иконки.|Android: установите приложение или добавьте его на главный экран через меню браузера, затем откройте.|Включите оповещения и разрешите уведомления. В настройках разрешите экран блокировки и звуки, если доступны. Проверьте фокусирование, беззвучный режим и громкость. Звук выбирает телефон.|Тест на экране блокировки (15 с)|Тест запланирован. Заблокируйте телефон; доставка ожидается после 15 секунд.',
    de:'Mobile Hinweise einrichten|iPhone oder iPad: Teilen → Zum Home-Bildschirm → Als Web-App öffnen (falls angeboten). Starte Unified Tools über das Symbol.|Android: Installiere die App oder füge sie über das Browsermenü zum Startbildschirm hinzu und öffne sie.|Aktiviere Hinweise und erlaube Mitteilungen. Erlaube Sperrbildschirm und Töne, falls verfügbar. Prüfe Fokus, Lautlosmodus und Lautstärke. Das Telefon wählt den Ton.|Sperrbildschirm-Test (15 s)|Test eingeplant. Sperre dein Telefon; Zustellung nach 15 Sekunden ohne Garantie.',
    it:'Configura avvisi mobili|iPhone o iPad: Condividi → Aggiungi alla schermata Home → Apri come app web (se disponibile). Apri Unified Tools dall’icona.|Android: installa l’app o aggiungila alla schermata Home dal menu del browser, poi aprila.|Attiva gli avvisi e consenti le notifiche. Nelle impostazioni consenti blocco schermo e suoni se disponibili. Verifica Full immersion, silenzioso e volume. Il telefono sceglie il suono.|Test schermo bloccato (15 s)|Test programmato. Blocca il telefono; consegna prevista dopo 15 secondi.',
    pl:'Skonfiguruj alerty mobilne|iPhone lub iPad: Udostępnij → Do ekranu początkowego → Otwórz jako aplikację webową (jeśli dostępne). Otwórz Unified Tools z ikony.|Android: zainstaluj aplikację lub dodaj ją do ekranu głównego z menu przeglądarki i otwórz.|Włącz alerty i zezwól na powiadomienia. W ustawieniach włącz ekran blokady i dźwięki, jeśli dostępne. Sprawdź tryb skupienia, ciszę i głośność. Telefon wybiera dźwięk.|Test ekranu blokady (15 s)|Test zaplanowany. Zablokuj telefon; dostarczenie po 15 sekundach nie jest gwarantowane.',
    zh:'移动提醒设置|iPhone 或 iPad：共享 → 添加到主屏幕 → 作为网页 App 打开（如有）。从图标打开 Unified Tools。|Android：从浏览器菜单安装应用或添加到主屏幕，然后打开。|启用提醒并允许通知。在手机设置中允许锁屏通知及声音（如有）。检查专注模式、静音和音量。后台声音由手机选择。|锁屏测试（15 秒）|测试已排队。请锁屏；将在 15 秒后尽力发送。',
    ja:'モバイル通知の設定|iPhone・iPad：共有 → ホーム画面に追加 → Webアプリとして開く（表示される場合）。アイコンから Unified Tools を開きます。|Android：ブラウザのメニューからアプリをインストールするかホーム画面に追加して開きます。|通知を有効にして許可します。端末の設定でロック画面とサウンド（利用可能な場合）を許可し、集中モード・消音・音量を確認してください。バックグラウンドの音は端末が選びます。|ロック画面テスト（15秒）|テストを予約しました。端末をロックしてください。15秒後の配信はベストエフォートです。',
    ar:'إعداد تنبيهات الهاتف|على iPhone أو iPad: مشاركة ← إضافة إلى الشاشة الرئيسية ← فتح كتطبيق ويب (إن توفر). افتح Unified Tools من الأيقونة.|على Android: ثبّت التطبيق أو أضفه إلى الشاشة الرئيسية من قائمة المتصفح ثم افتحه.|فعّل التنبيهات واسمح بالإشعارات. اسمح بإشعارات شاشة القفل والأصوات إن توفرت. تحقق من التركيز والصامت ومستوى الصوت. يختار الهاتف صوت الخلفية.|اختبار شاشة القفل (15 ث)|تم جدولة الاختبار. اقفل الهاتف؛ ستتم محاولة الإرسال بعد 15 ثانية.'
  };
  const failureLabels={
  "ko": "푸시 등록이 더 이상 유효하지 않습니다. 이 기기에서 알림을 다시 켜세요.|알림 서비스에서 요청을 완료하지 못했습니다. 나중에 다시 시도하세요.|기기 또는 브라우저 설정에서 알림을 허용한 다음 알림을 다시 켜세요.",
  "tr": "Bu anlık bildirim kaydı artık geçerli değil. Bu cihazda uyarıları yeniden etkinleştirin.|Uyarı hizmeti isteği tamamlayamadı. Daha sonra tekrar deneyin.|Cihaz veya tarayıcı ayarlarından bildirimlere izin verin, ardından uyarıları yeniden etkinleştirin.",
  "uk": "Ця реєстрація пуш-сповіщень більше не дійсна. Увімкніть сповіщення на цьому пристрої знову.|Службі сповіщень не вдалося виконати запит. Спробуйте пізніше.|Дозвольте сповіщення в налаштуваннях пристрою або браузера, а потім увімкніть їх знову.",
  "th": "การลงทะเบียนพุชนี้ใช้ไม่ได้แล้ว เปิดการแจ้งเตือนบนอุปกรณ์นี้อีกครั้ง|บริการแจ้งเตือนดำเนินการไม่สำเร็จ ลองใหม่ภายหลัง|อนุญาตการแจ้งเตือนในการตั้งค่าอุปกรณ์หรือเบราว์เซอร์ แล้วเปิดการแจ้งเตือนอีกครั้ง",
  "zh-Hant": "此推播訂閱已失效。請在此裝置上重新啟用提醒。|提醒服務未能完成請求。請稍後重試。|請在裝置或瀏覽器設定中允許通知，然後重新啟用提醒。",

    en:'This push registration is no longer valid. Enable alerts again on this device.|The alert service could not complete the request. Try again later.|Allow notifications in your device or browser settings, then enable alerts again.',
    es:'Esta suscripción push ya no es válida. Activa las alertas de nuevo en este dispositivo.|El servicio de alertas no pudo completar la solicitud. Inténtalo más tarde.|Permite las notificaciones en los ajustes del dispositivo o navegador y vuelve a activar las alertas.',
    pt:'Esta assinatura push não é mais válida. Ative os alertas novamente neste dispositivo.|O serviço de alertas não conseguiu concluir a solicitação. Tente novamente mais tarde.|Permita notificações nas configurações do dispositivo ou navegador e ative os alertas novamente.',
    fr:'Cet abonnement push n’est plus valide. Réactivez les alertes sur cet appareil.|Le service d’alertes n’a pas pu terminer la demande. Réessayez plus tard.|Autorisez les notifications dans les réglages de l’appareil ou du navigateur, puis réactivez les alertes.',
    ru:'Эта push-подписка больше не действует. Включите оповещения на этом устройстве заново.|Сервис оповещений не смог выполнить запрос. Повторите позже.|Разрешите уведомления в настройках устройства или браузера, затем включите оповещения заново.',
    de:'Dieses Push-Abo ist nicht mehr gültig. Aktiviere Hinweise auf diesem Gerät erneut.|Der Hinweisdienst konnte die Anfrage nicht abschließen. Versuche es später erneut.|Erlaube Mitteilungen in den Geräte- oder Browsereinstellungen und aktiviere die Hinweise erneut.',
    it:'Questa sottoscrizione push non è più valida. Riattiva gli avvisi su questo dispositivo.|Il servizio di avvisi non ha potuto completare la richiesta. Riprova più tardi.|Consenti le notifiche nelle impostazioni del dispositivo o del browser, poi riattiva gli avvisi.',
    pl:'Ta subskrypcja push jest już nieważna. Włącz alerty ponownie na tym urządzeniu.|Usługa alertów nie mogła wykonać żądania. Spróbuj ponownie później.|Zezwól na powiadomienia w ustawieniach urządzenia lub przeglądarki, a potem włącz alerty ponownie.',
    zh:'此推送订阅已失效。请在此设备上重新启用提醒。|提醒服务未能完成请求。请稍后重试。|请在设备或浏览器设置中允许通知，然后重新启用提醒。',
    ja:'このプッシュ通知の登録は無効になりました。この端末で通知を再度有効にしてください。|通知サービスでリクエストを完了できませんでした。後でもう一度お試しください。|端末またはブラウザの設定で通知を許可してから、通知を再度有効にしてください。',
    ar:'لم يعد اشتراك الإشعارات هذا صالحًا. فعّل التنبيهات مجددًا على هذا الجهاز.|تعذّر على خدمة التنبيهات إكمال الطلب. حاول مرة أخرى لاحقًا.|اسمح بالإشعارات في إعدادات الجهاز أو المتصفح، ثم فعّل التنبيهات مجددًا.'
  };
  const testLabels={
  "ko": "테스트를 보냈습니다. 푸시 서비스에서 접수했으며 이 기기의 수신을 기다리고 있습니다.|이 기기에 테스트가 도착했습니다. 배너가 표시되지 않았다면 알림 설정을 확인하세요.|이 기기에 테스트가 도착했지만 알림을 표시할 수 없었습니다. 알림 권한을 확인하세요.|전송 확인 전에 테스트 시간이 초과되었습니다. 다시 시도하세요.|이 기기의 수신을 확인할 수 없습니다. 잠금 화면 알림과 집중 모드 또는 방해금지 모드를 확인한 뒤 다시 시도하세요.",
  "tr": "Test gönderildi. Anlık bildirim hizmeti kabul etti. Cihazın yanıtı bekleniyor.|Test bu cihaza ulaştı. Bildirim başlığı görünmediyse bildirim ayarlarınızı kontrol edin.|Test bu cihaza ulaştı ancak bildirim gösterilemedi. Bildirim iznini kontrol edin.|Gönderim doğrulanamadan test zaman aşımına uğradı. Tekrar deneyin.|Bu cihazın bildirimi aldığı doğrulanamadı. Kilit ekranı bildirimlerini, Odak veya Rahatsız Etmeyin ayarlarını kontrol edip tekrar deneyin.",
  "uk": "Тест надіслано. Служба пуш-сповіщень прийняла його. Очікуємо на цей пристрій.|Тест надійшов на цей пристрій. Якщо банер не з’явився, перевірте налаштування сповіщень.|Тест надійшов на пристрій, але сповіщення не вдалося показати. Перевірте дозвіл на сповіщення.|Час очікування тесту минув без підтвердження надсилання. Повторіть спробу.|Отримання на цьому пристрої не підтверджено. Перевірте сповіщення на замкненому екрані й режим зосередження чи «Не турбувати», а потім повторіть спробу.",
  "th": "ส่งการทดสอบแล้ว บริการพุชรับคำขอแล้ว กำลังรออุปกรณ์นี้|อุปกรณ์นี้ได้รับการทดสอบแล้ว ถ้าไม่เห็นแบนเนอร์ ให้ตรวจสอบการตั้งค่าการแจ้งเตือน|อุปกรณ์นี้ได้รับการทดสอบแล้วแต่แสดงการแจ้งเตือนไม่ได้ ตรวจสอบสิทธิ์การแจ้งเตือน|หมดเวลาทดสอบโดยยังยืนยันการส่งไม่ได้ ลองอีกครั้ง|ยังไม่ได้รับการยืนยันจากอุปกรณ์นี้ ตรวจสอบการแจ้งเตือนบนหน้าจอล็อกและโหมดโฟกัสหรือห้ามรบกวน แล้วลองอีกครั้ง",
  "zh-Hant": "推播服務已接受測試通知，正在等候這部裝置接收。|測試已到達此裝置。如果未顯示橫幅，請檢查通知設定。|測試已到達此裝置，但無法顯示通知。請檢查通知權限。|測試逾時，未能確認傳送。請重試。|無法確認這部裝置是否已收到通知。請檢查鎖定畫面通知、專注或勿擾模式，再試一次。",

    en:'Test sent. Accepted by the push service; waiting for this device.|Test reached this device. If no banner appeared, check your notification settings.|Test reached this device, but its notification could not be displayed. Check notification permission.|Test timed out without a confirmed send. Try again.|No receipt confirmed on this device. Check lock-screen notifications and Focus or Do not disturb, then try again.',
    es:'Prueba enviada. El servicio push la aceptó; esperando a este dispositivo.|La prueba llegó a este dispositivo. Si no apareció un aviso, revisa los ajustes de notificaciones.|La prueba llegó, pero no se pudo mostrar. Revisa el permiso de notificaciones.|La prueba agotó el tiempo sin confirmar el envío. Inténtalo de nuevo.|No se confirmó la recepción en este dispositivo. Revisa las notificaciones de pantalla bloqueada y el modo Concentración o No molestar.',
    pt:'Teste enviado. O serviço push aceitou; aguardando este dispositivo.|O teste chegou a este dispositivo. Se nenhum aviso apareceu, verifique as configurações de notificações.|O teste chegou, mas a notificação não pôde ser exibida. Verifique a permissão de notificações.|O teste expirou sem envio confirmado. Tente novamente.|O recebimento não foi confirmado neste dispositivo. Verifique as notificações da tela bloqueada e o modo Foco ou Não perturbe.',
    fr:'Test envoyé. Accepté par le service push ; en attente de cet appareil.|Le test est arrivé sur cet appareil. Si aucune bannière ne s’affiche, vérifiez les réglages des notifications.|Le test est arrivé, mais la notification n’a pas pu s’afficher. Vérifiez l’autorisation des notifications.|Le test a expiré sans confirmation d’envoi. Réessayez.|Réception non confirmée sur cet appareil. Vérifiez les notifications sur écran verrouillé et le mode Concentration ou Ne pas déranger.',
    ru:'Тест отправлен. Сервис push принял его; ожидается получение устройством.|Тест получен этим устройством. Если баннера нет, проверьте настройки уведомлений.|Тест получен, но уведомление не удалось показать. Проверьте разрешение на уведомления.|Время теста истекло без подтверждения отправки. Повторите попытку.|Получение на этом устройстве не подтверждено. Проверьте уведомления на экране блокировки и режим «Фокусирование» или «Не беспокоить».',
    de:'Test gesendet. Vom Push-Dienst angenommen; warte auf dieses Gerät.|Der Test hat dieses Gerät erreicht. Falls kein Banner erschien, prüfe die Mitteilungseinstellungen.|Der Test ist angekommen, konnte aber nicht angezeigt werden. Prüfe die Berechtigung für Mitteilungen.|Der Test ist ohne bestätigten Versand abgelaufen. Versuche es erneut.|Der Empfang auf diesem Gerät ist nicht bestätigt. Prüfe Sperrbildschirm-Mitteilungen und Fokus oder Nicht stören.',
    it:'Test inviato. Accettato dal servizio push; in attesa di questo dispositivo.|Il test è arrivato su questo dispositivo. Se non è apparso un banner, controlla le impostazioni delle notifiche.|Il test è arrivato, ma non è stato possibile mostrare la notifica. Controlla il permesso per le notifiche.|Il test è scaduto senza conferma dell’invio. Riprova.|Ricezione non confermata su questo dispositivo. Controlla le notifiche sulla schermata di blocco e la modalità Concentrazione o Non disturbare.',
    pl:'Test wysłany. Usługa push go przyjęła; oczekiwanie na urządzenie.|Test dotarł do tego urządzenia. Jeśli nie pojawił się baner, sprawdź ustawienia powiadomień.|Test dotarł, ale nie udało się wyświetlić powiadomienia. Sprawdź uprawnienia do powiadomień.|Test wygasł bez potwierdzenia wysłania. Spróbuj ponownie.|Odbiór na tym urządzeniu nie został potwierdzony. Sprawdź powiadomienia na ekranie blokady i tryb Skupienie lub Nie przeszkadzać.',
    zh:'测试已发送。推送服务已接受，正在等待此设备接收。|测试已到达此设备。如果未显示横幅，请检查通知设置。|测试已到达此设备，但无法显示通知。请检查通知权限。|测试超时，未能确认发送。请重试。|未能确认此设备已接收。请检查锁屏通知及专注或勿扰模式，然后重试。',
    ja:'テストを送信しました。通知サービスが受け付け、この端末での受信を待っています。|この端末にテストが届きました。バナーが表示されなければ通知設定を確認してください。|テストは届きましたが、通知を表示できませんでした。通知の許可を確認してください。|送信を確認できないままテストがタイムアウトしました。再試行してください。|この端末での受信を確認できませんでした。ロック画面の通知と集中モード・通知停止の設定を確認し、再試行してください。',
    ar:'أُرسل الاختبار. قبلته خدمة الإشعارات، ويُنتظر وصوله إلى هذا الجهاز.|وصل الاختبار إلى هذا الجهاز. إذا لم يظهر تنبيه، فتحقق من إعدادات الإشعارات.|وصل الاختبار، لكن تعذّر عرض الإشعار. تحقق من إذن الإشعارات.|انتهت مهلة الاختبار دون تأكيد الإرسال. حاول مجددًا.|لم يُؤكد الاستلام على هذا الجهاز. تحقق من إشعارات شاشة القفل ووضع التركيز أو عدم الإزعاج، ثم حاول مجددًا.'
  };
  const syncLabels={
  "ko": "즐겨찾기 저장 중…|즐겨찾기 확인 안 됨|즐겨찾기 변경 사항이 알림에 반영됐는지 확인되지 않았습니다. 이 패널을 열거나 다른 변경을 적용해 다시 시도하세요.",
  "tr": "Favoriler kaydediliyor…|Favoriler doğrulanmadı|Favori değişikliklerinin uyarılara yansıdığı doğrulanamadı. Tekrar denemek için bu paneli açın veya bir değişiklik yapın.",
  "uk": "Збереження обраного…|Обране не підтверджено|Зміни в обраному для сповіщень не підтверджено. Відкрийте цю панель або внесіть зміну, щоб повторити спробу.",
  "th": "กำลังบันทึกรายการโปรด…|ยังไม่ยืนยันรายการโปรด|ยังไม่ยืนยันการเปลี่ยนแปลงรายการโปรดสำหรับการแจ้งเตือน เปิดแผงนี้หรือแก้ไขรายการเพื่อลองอีกครั้ง",
  "zh-Hant": "正在儲存收藏…|收藏尚未確認|提醒服務尚未確認收藏變更。開啟此面板或進行變更以重試。",

    en:'Saving favorites…|Favorites not confirmed|Favorite changes have not been confirmed for alerts. Open this panel or make a change to retry.',
    es:'Guardando favoritos…|Favoritos sin confirmar|No se han confirmado los cambios de favoritos para las alertas. Abre este panel o realiza un cambio para reintentar.',
    pt:'Salvando favoritos…|Favoritos não confirmados|As alterações dos favoritos para alertas não foram confirmadas. Abra este painel ou faça uma alteração para tentar novamente.',
    fr:'Enregistrement des favoris…|Favoris non confirmés|Les changements de favoris pour les alertes ne sont pas confirmés. Ouvrez ce panneau ou faites une modification pour réessayer.',
    ru:'Сохранение избранного…|Избранное не подтверждено|Изменения избранного для оповещений не подтверждены. Откройте эту панель или измените настройку, чтобы повторить попытку.',
    de:'Favoriten werden gespeichert…|Favoriten nicht bestätigt|Die Favoritenänderungen für Hinweise wurden nicht bestätigt. Öffne dieses Panel oder ändere eine Einstellung, um es erneut zu versuchen.',
    it:'Salvataggio dei preferiti…|Preferiti non confermati|Le modifiche ai preferiti per gli avvisi non sono state confermate. Apri questo pannello o apporta una modifica per riprovare.',
    pl:'Zapisywanie ulubionych…|Ulubione niepotwierdzone|Zmiany ulubionych dla alertów nie zostały potwierdzone. Otwórz ten panel lub wprowadź zmianę, aby ponowić próbę.',
    zh:'正在保存收藏…|收藏尚未确认|提醒服务尚未确认收藏更改。打开此面板或进行更改以重试。',
    ja:'お気に入りを保存中…|お気に入り未確認|通知用のお気に入りの変更が確認されていません。このパネルを開くか、設定を変更して再試行してください。',
    ar:'جارٍ حفظ المفضلة…|المفضلة غير مؤكدة|لم تُؤكد تغييرات المفضلة للتنبيهات. افتح هذه اللوحة أو أجرِ تغييرًا لإعادة المحاولة.'
  };
  const enrollmentLabels={
  "ko": "켜는 중…|기기 등록 중…|알림을 켜지 못했습니다. ‘이 기기에서 켜기’를 다시 선택하세요.",
  "tr": "Etkinleştiriliyor…|Bu cihaz kaydediliyor…|Uyarılar etkinleştirilemedi. Bu cihazda etkinleştir seçeneğini yeniden seçin.",
  "uk": "Увімкнення…|Реєстрація пристрою…|Сповіщення не ввімкнено. Знову виберіть «Увімкнути на цьому пристрої».",
  "th": "กำลังเปิดใช้…|กำลังลงทะเบียนอุปกรณ์นี้…|เปิดการแจ้งเตือนไม่สำเร็จ เลือกเปิดใช้บนอุปกรณ์นี้อีกครั้ง",
  "zh-Hant": "正在啟用…|正在註冊此裝置…|無法啟用提醒。請再選一次「在這部裝置上啟用」。",

    en:"Enabling…|Registering this device…|Alerts weren’t enabled. Select Enable on this device again.",
    es:"Activando…|Registrando este dispositivo…|No se activaron las alertas. Vuelve a pulsar Activar en este dispositivo.",
    pt:"Ativando…|Registrando este dispositivo…|Os alertas não foram ativados. Selecione Ativar neste dispositivo novamente.",
    fr:"Activation…|Enregistrement de cet appareil…|Les alertes ne sont pas activées. Sélectionnez de nouveau Activer sur cet appareil.",
    ru:"Включение…|Регистрация устройства…|Оповещения не включены. Снова нажмите «Включить на этом устройстве».",
    de:"Aktivierung…|Gerät wird registriert…|Hinweise wurden nicht aktiviert. Wähle erneut „Auf diesem Gerät aktivieren“.",
    it:"Attivazione…|Registrazione del dispositivo…|Avvisi non attivati. Seleziona di nuovo Attiva su questo dispositivo.",
    pl:"Włączanie…|Rejestrowanie urządzenia…|Nie włączono alertów. Ponownie wybierz „Włącz na tym urządzeniu”.",
    zh:"正在启用…|正在注册此设备…|未能启用提醒。请再次选择“在此设备上启用”。",
    ja:"有効化中…|この端末を登録しています…|通知を有効にできませんでした。もう一度「この端末で有効化」を選んでください。",
    ar:"جارٍ التفعيل…|جارٍ تسجيل هذا الجهاز…|لم يتم تفعيل التنبيهات. اختر التفعيل على هذا الجهاز مجددًا."
  };
  const {names,sanitize,errorDetail,limitMessage}=window.codexPush;
  const tools=window.codexAlertTools;
  const keys=names.flatMap(scope=>[tools[scope].key,...tools[scope].extraKeys]);
  const lang=()=>window.codexResolvedLanguage?.()||document.documentElement.lang;
  function favorites(scope){
    if(!names.includes(scope))return [];
    const {key,field}=tools[scope],value=window.codexPreferences.readJSON(key);
    return sanitize(scope,field===null?value:value?.[field]);
  }
  let state={},send,timer,dirty=false,revision=0,nextSync=0,inFlight,requested=false,flushQueued=false,syncFailed=false,syncFailure;
  const syncViews=new Set(),reflectSync=()=>{for(const render of syncViews)render()};
  const enabledKey=value=>names.filter(scope=>value.enabled?.includes(scope)).join('|');
  function request(scope,op,syncId){
    const filters={};
    if(['enable','disable','sync'].includes(op)){
      for(const s of names)if(state.enabled?.includes(s)||scope===s&&op==='enable')filters[s]=favorites(s);
    }
    send({action:'push',scope,op,filters,hidden:filters.bounties?window.codexPreferences.readJSON('codex-bounties-v1-hidden'):[],
      lang:lang(),...(syncId?{syncId}:{})});
  }
  function schedule(){
    clearTimeout(timer);
    if(!dirty||!requested||!state.enabled?.length||state.working||inFlight)return;
    // A test or older save may finish after the page is hidden. Do not leave
    // the next favorite revision behind a timer that a phone can suspend.
    if(document.hidden){
      if(!flushQueued){flushQueued=true;queueMicrotask(()=>{flushQueued=false;flush()})}
    }else timer=setTimeout(flush,800);
  }
  function changed(){
    // Edits can arrive before the first enrollment finishes. Keep them until
    // the host confirms the exact revision sent from this calculator.
    revision++;dirty=true;requested=true;schedule();reflectSync();
  }
  function flush(){
    if(!dirty||!requested||!state.enabled?.length||state.working||inFlight||!window.codexPreferences)return;
    const limited=[syncFailure,state.failure].filter(f=>f?.code==='limit'&&['api','edits'].includes(f.reason)&&
      Number.isSafeInteger(f.retryAt)&&f.retryAt>Date.now()).sort((a,b)=>b.retryAt-a.retryAt)[0];
    if(limited){syncFailed=true;syncFailure=limited;reflectSync();return}
    const id=nextSync=nextSync%1e9+1;
    inFlight={id,revision};requested=false;syncFailed=false;syncFailure=undefined;reflectSync();
    request(state.enabled[0],'sync',id);
  }
  function resume(){if(!document.hidden)changed()}
  window.addEventListener('storage',e=>{if(keys.includes(e.key)||!e.key)changed()});
  window.addEventListener('online',changed);
  window.addEventListener('focus',resume);
  window.addEventListener('pageshow',resume);
  document.addEventListener('codex-language-changed',changed);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();else resume()});
  function receive(next,post){
    const before=state;
    state=next||{};send=post;
    const result=state.syncResult;
    if(inFlight&&result?.id===inFlight.id&&typeof result.ok==='boolean'){
      dirty=!result.ok||inFlight.revision!==revision;
      syncFailed=!result.ok&&!state.working;
      syncFailure=syncFailed?result.failure:undefined;
      inFlight=null;
      // A failed save waits for a new edit, foreground return or reconnect.
      // A request rejected while another action is busy may run after it ends.
      requested=dirty&&(requested||result.ok||!!state.working);
    }
    if(enabledKey(before)!==enabledKey(state)){
      if(state.enabled?.length)changed();
      else{clearTimeout(timer);inFlight=null;requested=false;syncFailed=false;syncFailure=undefined}
    }
    schedule();reflectSync();
  }
  function bind(box,scope){
    if(!names.includes(scope))return ()=>{};
    const panel=document.createElement('details');
    panel.className='desktop-alert mission-push';panel.dataset.localized='';panel.dataset.push=scope;
    box.after(panel);
    const make=(tag,parent=panel)=>{
      const el=document.createElement(tag);parent.append(el);
      if(tag==='button')el.type='button';
      return el;
    };
    const summary=make('summary'),hint=make('small'),guide=make('details'),guideTitle=make('summary',guide);
    guide.className='mobile-alert-guide';
    const steps=make('ol',guide),install=make('li',steps),permission=make('li',steps);
    const row=make('div'),toggle=make('button',row),test=make('button',row),delayed=make('button',row);
    const settings=make('div'),stop=make('button',settings),status=make('small'),syncStatus=make('small');
    status.id='push-status-'+scope;
    toggle.setAttribute('aria-describedby',status.id);
    status.setAttribute('aria-atomic','true');
    status.setAttribute('role','status');
    syncStatus.setAttribute('role','status');syncStatus.dataset.pushSync=scope;
    let syncLocale='en';
    const renderSync=()=>{
      const t=(labels[syncLocale]||labels.en).split('|'),s=(syncLabels[syncLocale]||syncLabels.en).split('|');
      const on=state.enabled?.includes(scope),pending=on&&dirty;
      summary.textContent=t[0]+(on?' · '+(pending?s[syncFailed?1:0]:t[11]):'');
      // One save contains every enabled tracker. Keep its outcome separate
      // from a test receipt, which says nothing about these favorite changes.
      const message=pending&&syncFailed?s[2]:on&&!favorites(scope).length?t[10]:'';
      const limit=pending&&syncFailed?limitMessage(syncFailure,syncLocale):'';
      const detail=pending&&syncFailed?errorDetail(syncFailure):'';
      syncStatus.textContent=message+(limit?' '+limit:detail?' ('+detail+')':'');
      syncStatus.hidden=!syncStatus.textContent;
    };
    syncViews.add(renderSync);
    panel.ontoggle=()=>{
      if(!panel.open)return;
      if(state.enabled?.includes(scope)&&dirty)resume();
      else if(state.supported&&!state.enabled?.length&&!state.other)request(scope,'ready');
    };
    toggle.onclick=()=>request(scope,state.enabled?.includes(scope)?'disable':'enable');
    test.onclick=()=>request(scope,'test');
    delayed.onclick=()=>request(scope,'delayedTest');
    stop.onclick=()=>request(scope,'allOff');
    return (locale,words)=>{
      const t=(labels[locale]||labels.en).split('|'),m=(mobileLabels[locale]||mobileLabels.en).split('|'),on=state.enabled?.includes(scope);
      guide.hidden=!state.mobile;guideTitle.textContent=m[0];install.textContent=m[state.ios?1:2];permission.textContent=m[3];
      if(state.ios&&!state.supported&&state.mobile&&!guide.dataset.opened){guide.open=true;guide.dataset.opened='1'}
      delayed.textContent=m[4];delayed.hidden=!on;
      hint.textContent=state.pending?t[9]:state.other?t[8]:!state.supported?t[7]:t[1];
      if(window.codexMemory&&state.supported&&!state.pending&&!state.other)
        hint.textContent+=' '+(accountSyncHint[locale]||accountSyncHint.en);
      const [starting,registering,retry]=(enrollmentLabels[locale]||enrollmentLabels.en).split('|');
      const enabling=state.enabling===scope;
      toggle.setAttribute('aria-busy',String(enabling));
      toggle.textContent=enabling?starting:on?t[3]:t[2];toggle.hidden=!state.supported||state.other||state.pending;
      test.textContent=words[1];test.hidden=!on;stop.textContent=t[4];
      stop.hidden=!state.other&&!state.pending&&!state.enabled?.length;
      for(const el of [toggle,test,delayed,stop])el.disabled=!!state.working;
      const f=(failureLabels[locale]||failureLabels.en).split('|');
      const result=(testLabels[locale]||testLabels.en).split('|');
      const message=state.noticeScope===scope&&({retry,dismissed:words[9],permission:state.mobile?f[2]:words[2]||f[2],expired:f[0],service:f[1],sent:result[0],queued:m[5],
        received:result[1],displayFailed:result[2],testExpired:result[3],unconfirmed:result[4],limit:limitMessage(state.failure,locale)||t[6],error:words[10]})[state.notice];
      const detail=message?errorDetail(state.failure):'';
      status.textContent=enabling?(state.asking?words[8]:registering):message?message+(detail?' ('+detail+')':''):'';
      status.hidden=!status.textContent;
      syncLocale=locale;renderSync();
    };
  }
  window.codexPushControls={changed,receive,bind};
})();
