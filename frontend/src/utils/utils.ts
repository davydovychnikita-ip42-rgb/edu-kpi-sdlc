export function ParseErrorMessage(message: string) {
  const indexOfCurlyBrace = message.indexOf('{');
  const validJsonString = message.slice(indexOfCurlyBrace);
  const errorMessage = JSON.parse(validJsonString).message;
  return errorMessage;
}