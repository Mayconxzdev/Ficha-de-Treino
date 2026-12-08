/** Browser-only installability detection. Keep these helpers testable outside React. */
export type InstallPlatform = 'ios' | 'android' | 'desktop';

export function identifyInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  if (/iPad|iPhone|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  return 'desktop';
}

export function isStandalone(displayMode: boolean, iosStandalone = false): boolean {
  return Boolean(displayMode || iosStandalone);
}

export function installInstructions(platform: InstallPlatform, browser: string): string[] {
  if (platform === 'ios') {
    return ['Abra o menu Compartilhar do navegador (ícone de quadrado com seta).', 'Toque em “Adicionar à Tela de Início” (ou “Adicionar à Tela Inicial”).', 'Confirme em “Adicionar” e abra o ícone TreinoFicha.'];
  }
  if (platform === 'android') {
    return ['No Chrome ou navegador compatível, abra o menu ⋮.', 'Escolha “Instalar app” ou “Adicionar à tela inicial”.', 'Confirme a instalação e abra o ícone TreinoFicha.'];
  }
  return browser === 'safari'
    ? ['No Safari, abra Arquivo > Adicionar ao Dock (quando disponível).', 'Confirme a instalação para abrir como aplicativo.']
    : ['Abra o menu ⋮ do navegador.', 'Procure “Instalar TreinoFicha” ou “Instalar esta página como app”.', 'Confirme para abrir sem a barra de endereços.'];
}

export function detectBrowser(ua: string): string {
  return /Safari/i.test(ua) && !/(Chrome|Chromium|CriOS|Edg|OPR)/i.test(ua) ? 'safari' : 'other';
}