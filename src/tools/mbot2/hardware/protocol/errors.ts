const errors: Record<number, string> = {
  [-32001]: 'Inkompatible Protokollversion. Prüfe, ob Broker und iPad-App Version 0.2.0 unterstützen.',
  [-32002]: 'Diese Funktion wird nicht unterstützt.',
  [-32003]: 'Bluetooth ist nicht verfügbar.',
  [-32004]: 'Bitte erlaube Bluetooth auf dem iPad.',
  [-32005]: 'Roboter nicht gefunden. Starte die Suche erneut.',
  [-32006]: 'Der Roboter ist bereits belegt.',
  [-32007]: 'Der ausgewählte Roboter ist nicht verbunden.',
  [-32008]: 'Es läuft bereits eine Übertragung.',
  [-32009]: 'Die Bestätigung am iPad wurde abgelehnt oder ist abgelaufen.',
  [-32010]: 'Übertragung fehlgeschlagen. Prüfe den Roboter.',
  [-32011]: 'Übertragung abgebrochen.',
  [-32012]: 'Der Kopplungscode ist ungültig oder abgelaufen.',
  [-32013]: 'Die Sitzung ist beendet oder abgelaufen.',
  [-32014]: 'Die Sitzung kann nicht wiederhergestellt werden.',
  [-32015]: 'Zeitüberschreitung. Prüfe die Verbindung.',
  [-32016]: 'Die Übertragung lässt sich nicht mehr abbrechen.',
  [-32017]: 'Größen- oder Kapazitätsgrenze überschritten.',
  [-32018]: 'Die Aktion ist gerade nicht möglich.',
  [-32019]: 'Der Vorgang ist nicht mehr bekannt.',
  [-32020]: 'Das iPad ist nicht erreichbar.',
};

export class HardwareError extends Error {
  constructor(readonly code: number, reason?: string) {
    super(reason ?? errors[code] ?? 'Ungültige Antwort oder Protokollfehler.');
  }
}
