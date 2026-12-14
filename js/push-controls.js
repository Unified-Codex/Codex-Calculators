// Only the calculator renders controls. The same channel works in the isolated account frame.
(()=>{
  const labels={
    en:'Alerts while closed|Send favorite mission alerts to this device even when Codex Calcs is closed. This shares alert filters and a private push subscription with the alert service.|Enable on this device|Disable for this tracker|Stop all push alerts|Test sent. Check your notifications.|Delivery is limited. Try again later.|Open from the Home Screen on iPhone or iPad. This browser may not support push.|Another profile uses push on this device. Stop it before switching.|Reconnect to finish turning off push.|Star a mission to receive alerts.|On',
    es:'Alertas con la web cerrada|Recibe avisos de misiones favoritas aunque cierres Codex Calcs. Se comparten filtros y una suscripción privada con el servicio.|Activar en este dispositivo|Desactivar para este rastreador|Detener todas las alertas push|Prueba enviada. Revisa tus notificaciones.|La entrega está limitada. Inténtalo más tarde.|En iPhone o iPad abre desde la pantalla de inicio. Este navegador podría no admitir push.|Otro perfil usa push. Desactívalo para cambiar.|Reconéctate para desactivar push.|Marca una misión favorita para recibir avisos.|Activo',
    pt:'Alertas com o site fechado|Receba avisos das missões favoritas mesmo com o site fechado. Os filtros e uma assinatura privada são enviados ao serviço.|Ativar neste dispositivo|Desativar neste rastreador|Parar todos os alertas push|Teste enviado. Confira as notificações.|O envio está limitado. Tente novamente mais tarde.|No iPhone ou iPad, abra pela tela inicial. O navegador pode não aceitar push.|Outro perfil usa push. Desative antes de trocar.|Reconecte para terminar de desativar.|Marque uma missão favorita para receber alertas.|Ativo',
    fr:'Alertes site fermé|Recevez les alertes des missions favorites même après fermeture. Le service reçoit vos filtres et un abonnement privé.|Activer sur cet appareil|Désactiver pour ce suivi|Arrêter toutes les alertes push|Test envoyé. Consultez vos notifications.|Les envois sont limités. Réessayez plus tard.|Sur iPhone ou iPad, ouvrez depuis l’écran d’accueil. Ce navigateur peut ne pas gérer les notifications push.|Un autre profil utilise le push. Désactivez-le avant de changer.|Reconnectez-vous pour terminer la désactivation.|Ajoutez une mission aux favoris pour recevoir des alertes.|Actif',
    ru:'Оповещения при закрытом сайте|Получайте уведомления об избранных миссиях даже при закрытом сайте. Сервис получит фильтры и приватную подписку.|Включить на этом устройстве|Отключить для этого трекера|Отключить все push-уведомления|Тест отправлен. Проверьте уведомления.|Отправка ограничена. Повторите позже.|На iPhone и iPad откройте с экрана «Домой». Браузер может не поддерживать push.|Push включён в другом профиле. Сначала отключите его.|Подключитесь к сети для отключения.|Добавьте миссию в избранное для оповещений.|Вкл.',
    de:'Hinweise bei geschlossener Seite|Erhalte Hinweise zu Favoriten auch bei geschlossener Seite. Der Dienst erhält deine Filter und ein privates Push-Abo.|Auf diesem Gerät aktivieren|Für diesen Tracker deaktivieren|Alle Push-Hinweise beenden|Test gesendet. Prüfe die Mitteilungen.|Die Zustellung ist begrenzt. Versuche es später erneut.|Auf iPhone oder iPad vom Home-Bildschirm öffnen. Dieser Browser unterstützt Push eventuell nicht.|Ein anderes Profil nutzt Push. Vor dem Wechsel deaktivieren.|Zum Abschalten erneut verbinden.|Markiere eine Mission als Favorit, um Hinweise zu erhalten.|Aktiv',
    it:'Avvisi a sito chiuso|Ricevi avvisi per le missioni preferite anche a sito chiuso. Il servizio riceve i filtri e una sottoscrizione privata.|Attiva su questo dispositivo|Disattiva per questo tracker|Ferma tutti gli avvisi push|Test inviato. Controlla le notifiche.|Gli invii sono limitati. Riprova più tardi.|Su iPhone o iPad apri dalla schermata Home. Il browser potrebbe non supportare il push.|Un altro profilo usa il push. Disattivalo prima di cambiare.|Riconnettiti per completare la disattivazione.|Aggiungi una missione ai preferiti per gli avvisi.|Attivo',
    pl:'Alerty po zamknięciu strony|Otrzymuj alerty ulubionych misji po zamknięciu strony. Usługa otrzyma filtry i prywatną subskrypcję.|Włącz na tym urządzeniu|Wyłącz dla tego narzędzia|Wyłącz wszystkie alerty push|Wysłano test. Sprawdź powiadomienia.|Wysyłanie jest ograniczone. Spróbuj ponownie później.|Na iPhonie i iPadzie otwórz z ekranu początkowego. Ta przeglądarka może nie obsługiwać push.|Inny profil używa push. Wyłącz je przed zmianą.|Połącz się z siecią, aby dokończyć wyłączanie.|Oznacz misję jako ulubioną, aby otrzymywać alerty.|Wł.',
    zh:'关闭网站后仍接收提醒|关闭网站后也能收到收藏任务提醒。提醒服务将收到筛选条件和专属推送订阅。|在此设备启用|对此工具停用|停止全部推送|测试已发送，请查看通知。|发送受到限制，请稍后重试。|在 iPhone 或 iPad 上请从主屏幕打开。此浏览器可能不支持推送。|其他配置正在使用推送，请先停用。|重新联网以完成停用。|收藏任务即可收到提醒。|已启用',
    ja:'サイトを閉じた後も通知|サイトを閉じてもお気に入りのミッションを通知します。通知条件と専用の購読情報をサービスに送信します。|この端末で有効にする|このツールで無効にする|すべてのプッシュ通知を停止|テストを送信しました。通知を確認してください。|送信が制限されています。後でもう一度お試しください。|iPhone・iPadではホーム画面から開いてください。このブラウザは非対応の可能性があります。|別のプロフィールが使用中です。切り替える前に停止してください。|接続後に停止を完了します。|ミッションをお気に入りに登録すると通知されます。|有効',
    ar:'تنبيهات بعد إغلاق الموقع|تلقّ تنبيهات المهام المفضلة حتى بعد إغلاق الموقع. ستتلقى الخدمة عوامل التصفية واشتراكًا خاصًا بالإشعارات.|تفعيل على هذا الجهاز|إيقاف لهذا المتتبع|إيقاف كل الإشعارات الفورية|تم إرسال الاختبار. تحقق من الإشعارات.|الإرسال محدود. أعد المحاولة لاحقًا.|على iPhone وiPad افتح من الشاشة الرئيسية. قد لا يدعم المتصفح الإشعارات الفورية.|ملف آخر يستخدم الإشعارات. أوقفها قبل التبديل.|أعد الاتصال لإكمال الإيقاف.|أضف مهمة إلى المفضلة لتلقي التنبيهات.|مفعّل'
  };
  const accountSyncHint={
    en:'If you change favorites on another device, reopen Codex Calcs on this device to update its alerts.',
    es:'Si cambias tus favoritos en otro dispositivo, vuelve a abrir Codex Calcs en este dispositivo para actualizar sus alertas.',
    pt:'Se alterar os favoritos em outro dispositivo, abra o Codex Calcs novamente neste dispositivo para atualizar os alertas.',
    fr:'Si vous modifiez vos favoris sur un autre appareil, rouvrez Codex Calcs sur cet appareil pour actualiser ses alertes.',
    ru:'Если вы изменили избранное на другом устройстве, снова откройте Codex Calcs на этом устройстве, чтобы обновить его оповещения.',
    de:'Wenn du Favoriten auf einem anderen Gerät änderst, öffne Codex Calcs auf diesem Gerät erneut, um die Hinweise zu aktualisieren.',
    it:'Se modifichi i preferiti su un altro dispositivo, riapri Codex Calcs su questo dispositivo per aggiornare gli avvisi.',
    pl:'Jeśli zmienisz ulubione na innym urządzeniu, ponownie otwórz Codex Calcs na tym urządzeniu, aby zaktualizować alerty.',
    zh:'如果在其他设备上更改了收藏，请在本设备上重新打开 Codex Calcs 以更新提醒。',
    ja:'別の端末でお気に入りを変更した場合は、この端末で Codex Calcs を開き直して通知を更新してください。',
    ar:'إذا غيّرت المفضلة على جهاز آخر، فأعِد فتح Codex Calcs على هذا الجهاز لتحديث تنبيهاته.'
  };
  const mobileLabels={
    en:'Mobile alert setup|iPhone or iPad: use Share → Add to Home Screen → Open as Web App (if offered). Launch Codex Calcs from that icon.|Android: use the browser menu to install the app or add it to your Home Screen, then open it.|Enable alerts and allow notifications. In phone settings, allow lock-screen alerts and Sounds if available. Check Focus, silent mode and volume. The phone chooses the background sound.|Lock-screen test (15 s)|Test queued. Lock your phone now; delivery is best effort after 15 seconds.',
    es:'Configurar alertas móviles|iPhone o iPad: Compartir → Añadir a pantalla de inicio → Abrir como app web (si aparece). Abre Codex Calcs desde el icono.|Android: instala la app o añádela a la pantalla de inicio desde el menú del navegador y ábrela.|Activa las alertas y permite las notificaciones. En Ajustes, permite avisos en pantalla bloqueada y sonidos si están disponibles. Comprueba Concentración, silencio y volumen. El teléfono elige el sonido.|Prueba con pantalla bloqueada (15 s)|Prueba programada. Bloquea el teléfono; se intentará entregar después de 15 segundos.',
    pt:'Configurar alertas móveis|iPhone ou iPad: Compartilhar → Adicionar à Tela de Início → Abrir como app web (se disponível). Abra Codex Calcs pelo ícone.|Android: instale o app ou adicione à tela inicial pelo menu do navegador e abra-o.|Ative os alertas e permita notificações. Nos ajustes, permita alertas na tela bloqueada e sons se disponíveis. Verifique Foco, modo silencioso e volume. O telefone escolhe o som.|Teste com tela bloqueada (15 s)|Teste agendado. Bloqueie o telefone; a entrega será tentada após 15 segundos.',
    fr:'Configurer les alertes mobiles|iPhone ou iPad : Partager → Sur l’écran d’accueil → Ouvrir comme app web (si proposé). Ouvrez Codex Calcs via l’icône.|Android : installez l’app ou ajoutez-la à l’écran d’accueil via le menu du navigateur, puis ouvrez-la.|Activez les alertes et autorisez les notifications. Dans Réglages, autorisez l’écran verrouillé et les sons si disponibles. Vérifiez Concentration, mode silencieux et volume. Le téléphone choisit le son.|Test écran verrouillé (15 s)|Test programmé. Verrouillez votre téléphone ; envoi prévu après 15 secondes.',
    ru:'Настройка мобильных оповещений|iPhone или iPad: Поделиться → На экран «Домой» → Открыть как веб-приложение (если доступно). Откройте Codex Calcs с иконки.|Android: установите приложение или добавьте его на главный экран через меню браузера, затем откройте.|Включите оповещения и разрешите уведомления. В настройках разрешите экран блокировки и звуки, если доступны. Проверьте фокусирование, беззвучный режим и громкость. Звук выбирает телефон.|Тест на экране блокировки (15 с)|Тест запланирован. Заблокируйте телефон; доставка ожидается после 15 секунд.',
    de:'Mobile Hinweise einrichten|iPhone oder iPad: Teilen → Zum Home-Bildschirm → Als Web-App öffnen (falls angeboten). Starte Codex Calcs über das Symbol.|Android: Installiere die App oder füge sie über das Browsermenü zum Startbildschirm hinzu und öffne sie.|Aktiviere Hinweise und erlaube Mitteilungen. Erlaube Sperrbildschirm und Töne, falls verfügbar. Prüfe Fokus, Lautlosmodus und Lautstärke. Das Telefon wählt den Ton.|Sperrbildschirm-Test (15 s)|Test eingeplant. Sperre dein Telefon; Zustellung nach 15 Sekunden ohne Garantie.',
    it:'Configura avvisi mobili|iPhone o iPad: Condividi → Aggiungi alla schermata Home → Apri come app web (se disponibile). Apri Codex Calcs dall’icona.|Android: installa l’app o aggiungila alla schermata Home dal menu del browser, poi aprila.|Attiva gli avvisi e consenti le notifiche. Nelle impostazioni consenti blocco schermo e suoni se disponibili. Verifica Full immersion, silenzioso e volume. Il telefono sceglie il suono.|Test schermo bloccato (15 s)|Test programmato. Blocca il telefono; consegna prevista dopo 15 secondi.',
    pl:'Skonfiguruj alerty mobilne|iPhone lub iPad: Udostępnij → Do ekranu początkowego → Otwórz jako aplikację webową (jeśli dostępne). Otwórz Codex Calcs z ikony.|Android: zainstaluj aplikację lub dodaj ją do ekranu głównego z menu przeglądarki i otwórz.|Włącz alerty i zezwól na powiadomienia. W ustawieniach włącz ekran blokady i dźwięki, jeśli dostępne. Sprawdź tryb skupienia, ciszę i głośność. Telefon wybiera dźwięk.|Test ekranu blokady (15 s)|Test zaplanowany. Zablokuj telefon; dostarczenie po 15 sekundach nie jest gwarantowane.',
    zh:'移动提醒设置|iPhone 或 iPad：共享 → 添加到主屏幕 → 作为网页 App 打开（如有）。从图标打开 Codex Calcs。|Android：从浏览器菜单安装应用或添加到主屏幕，然后打开。|启用提醒并允许通知。在手机设置中允许锁屏通知及声音（如有）。检查专注模式、静音和音量。后台声音由手机选择。|锁屏测试（15 秒）|测试已排队。请锁屏；将在 15 秒后尽力发送。',
    ja:'モバイル通知の設定|iPhone・iPad：共有 → ホーム画面に追加 → Webアプリとして開く（表示される場合）。アイコンから Codex Calcs を開きます。|Android：ブラウザのメニューからアプリをインストールするかホーム画面に追加して開きます。|通知を有効にして許可します。端末の設定でロック画面とサウンド（利用可能な場合）を許可し、集中モード・消音・音量を確認してください。バックグラウンドの音は端末が選びます。|ロック画面テスト（15秒）|テストを予約しました。端末をロックしてください。15秒後の配信はベストエフォートです。',
    ar:'إعداد تنبيهات الهاتف|على iPhone أو iPad: مشاركة ← إضافة إلى الشاشة الرئيسية ← فتح كتطبيق ويب (إن توفر). افتح Codex Calcs من الأيقونة.|على Android: ثبّت التطبيق أو أضفه إلى الشاشة الرئيسية من قائمة المتصفح ثم افتحه.|فعّل التنبيهات واسمح بالإشعارات. اسمح بإشعارات شاشة القفل والأصوات إن توفرت. تحقق من التركيز والصامت ومستوى الصوت. يختار الهاتف صوت الخلفية.|اختبار شاشة القفل (15 ث)|تم جدولة الاختبار. اقفل الهاتف؛ ستتم محاولة الإرسال بعد 15 ثانية.'
  };
  const failureLabels={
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
  const movingLabels={
    en:'Using both sites?|Both sites can notify you. After confirming alerts on the new site, use this button on the old site. It stops desktop and push notifications for all trackers in this profile on this device only. Sound settings stay the same.|Stop alerts here|Desktop and push notifications stopped here.',
    es:'¿Usas ambos sitios?|Ambos sitios pueden avisarte. Tras verificar las alertas en el nuevo sitio, usa este botón en el anterior. Desactiva los avisos de escritorio y push de todos los rastreadores solo para este perfil en este dispositivo. El sonido no cambia.|Desactivar alertas aquí|Avisos de escritorio y push desactivados aquí.',
    pt:'Usa os dois sites?|Os dois sites podem enviar avisos. Após confirmar os alertas no novo site, use este botão no antigo. Ele desativa as notificações de desktop e push de todos os rastreadores só para este perfil neste dispositivo. O som não muda.|Desativar alertas aqui|Notificações de desktop e push desativadas aqui.',
    fr:'Vous utilisez les deux sites ?|Les deux sites peuvent vous avertir. Après avoir vérifié les alertes du nouveau site, utilisez ce bouton sur l’ancien. Il désactive les notifications de bureau et push de tous les suivis pour ce profil sur cet appareil uniquement. Le son reste inchangé.|Arrêter les alertes ici|Notifications de bureau et push désactivées ici.',
    ru:'Пользуетесь обоими сайтами?|Оба сайта могут отправлять уведомления. Проверив их на новом сайте, нажмите эту кнопку на старом. Она отключит уведомления на рабочем столе и push-уведомления всех трекеров только для этого профиля на этом устройстве. Звук не изменится.|Отключить уведомления здесь|Уведомления на рабочем столе и push-уведомления здесь отключены.',
    de:'Beide Websites in Gebrauch?|Beide können dich benachrichtigen. Prüfe die Hinweise auf der neuen Website und nutze dann diese Taste auf der alten. Sie stoppt Desktop- und Push-Hinweise aller Tracker nur für dieses Profil auf diesem Gerät. Der Ton bleibt unverändert.|Hinweise hier stoppen|Desktop- und Push-Hinweise hier gestoppt.',
    it:'Usi entrambi i siti?|Entrambi i siti possono avvisarti. Dopo aver verificato gli avvisi sul nuovo sito, usa questo pulsante sul vecchio. Disattiva le notifiche desktop e push di tutti i tracker solo per questo profilo su questo dispositivo. L’audio non cambia.|Disattiva gli avvisi qui|Notifiche desktop e push disattivate qui.',
    pl:'Korzystasz z obu stron?|Obie strony mogą wysyłać powiadomienia. Po sprawdzeniu alertów na nowej stronie użyj tego przycisku na starej. Wyłączy powiadomienia na pulpicie i push ze wszystkich narzędzi tylko dla tego profilu na tym urządzeniu. Ustawienia dźwięku się nie zmienią.|Wyłącz alerty tutaj|Powiadomienia na pulpicie i push zostały tutaj wyłączone.',
    zh:'同时使用两个网站？|两个网站都可能发送通知。确认新网站的提醒正常后，在旧网站上使用此按钮。它只会关闭此设备上当前用户所有追踪器的桌面和推送通知，声音设置保持不变。|关闭此处的提醒|此处的桌面和推送通知已关闭。',
    ja:'両方のサイトを使っていますか？|両方から通知が届く場合があります。新サイトで通知を確認してから、旧サイトでこのボタンを押してください。この端末のこのプロフィールに限り、全トラッカーのデスクトップ通知とプッシュ通知を停止します。音の設定は変わりません。|ここで通知を停止|このサイトのデスクトップ通知とプッシュ通知を停止しました。',
    ar:'هل تستخدم الموقعين؟|قد يرسل كلا الموقعين إشعارات. بعد التأكد من عمل التنبيهات على الموقع الجديد، استخدم هذا الزر على الموقع القديم. يوقف إشعارات سطح المكتب والدفع لجميع المتتبعات لهذا الملف الشخصي على هذا الجهاز فقط. تبقى إعدادات الصوت كما هي.|إيقاف التنبيهات هنا|توقفت إشعارات سطح المكتب والدفع هنا.'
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
    const moving=make('details'),movingTitle=make('summary',moving),help=make('small',moving),retire=make('button',moving);
    retire.dataset.retireAlerts=scope;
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
    retire.onclick=()=>send({action:'retire',scope});
    return (locale,words,retired=false)=>{
      const t=(labels[locale]||labels.en).split('|'),m=(mobileLabels[locale]||mobileLabels.en).split('|'),on=state.enabled?.includes(scope);
      guide.hidden=!state.mobile;guideTitle.textContent=m[0];install.textContent=m[state.ios?1:2];permission.textContent=m[3];
      if(state.ios&&!state.supported&&state.mobile&&!guide.dataset.opened){guide.open=true;guide.dataset.opened='1'}
      delayed.textContent=m[4];delayed.hidden=!on;
      hint.textContent=state.pending?t[9]:state.other?t[8]:!state.supported?t[7]:t[1];
      if(window.codexMemory&&state.supported&&!state.pending&&!state.other)
        hint.textContent+=' '+(accountSyncHint[locale]||accountSyncHint.en);
      toggle.textContent=on?t[3]:t[2];toggle.hidden=!state.supported||state.other||state.pending;
      test.textContent=words[1];test.hidden=!on;stop.textContent=t[4];
      stop.hidden=!state.other&&!state.pending&&!state.enabled?.length;
      const move=(movingLabels[locale]||movingLabels.en).split('|');
      movingTitle.textContent=move[0];help.textContent=move[1];retire.textContent=move[2];
      moving.hidden=!!(state.other||state.pending)||!state.enabled?.length&&!names.some(id=>window.codexDesktop?.enabled(id));
      if(moving.hidden)moving.open=false;
      for(const el of [toggle,test,delayed,stop,retire])el.disabled=!!state.working;
      const f=(failureLabels[locale]||failureLabels.en).split('|');
      const result=(testLabels[locale]||testLabels.en).split('|');
      const message=state.noticeScope===scope&&({permission:f[2],expired:f[0],service:f[1],sent:result[0],queued:m[5],
        received:result[1],displayFailed:result[2],testExpired:result[3],unconfirmed:result[4],limit:limitMessage(state.failure,locale)||t[6],error:words[10]})[state.notice];
      const detail=message?errorDetail(state.failure):'';
      status.textContent=retired?move[3]:message?message+(detail?' ('+detail+')':''):'';
      status.hidden=!status.textContent;
      syncLocale=locale;renderSync();
    };
  }
  window.codexPushControls={changed,receive,bind};
})();
