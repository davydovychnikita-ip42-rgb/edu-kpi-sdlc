export function ParseErrorMessage(message: string) {
  const indexOfCurlyBrace = message.indexOf('{');
  const validJsonString = message.slice(indexOfCurlyBrace);
  const errorMessage = JSON.parse(validJsonString).message;
  return errorMessage;
}

export function cropText(text: string, textLength: number) {
  if (!text) {
    return text;
  }
  if (text.length <= textLength) {
    return text;
  }
  return text.slice(0, textLength).concat('...');
}