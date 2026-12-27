'use client';
import { startTransition, useEffect, useRef, type FormEvent } from 'react';

/** Captura inclusive o botão enviado antes de desabilitar campos. Não dispara o reset de form action.
 * Use junto com `action={acao}` no mesmo form: se a pessoa enviar antes de a página carregar toda, o React repete o envio; depois, só este vale. */
export function enviarSemLimpar(acao: (dados: FormData) => void, limpar: readonly string[] = []) {
  return (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const form = evento.currentTarget;
    const botao = (evento.nativeEvent as SubmitEvent).submitter;
    const dados = new FormData(form, botao);
    for (const nome of limpar) {
      const campo = form.elements.namedItem(nome);
      if (campo instanceof HTMLInputElement) campo.value = '';
    }
    startTransition(() => acao(dados));
  };
}

/** A resposta/tentativa distingue erros iguais em envios consecutivos. */
export function useFocoErro<T extends HTMLElement = HTMLParagraphElement>(erro: unknown, resposta?: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => { if (erro) ref.current?.focus(); }, [erro, resposta]);
  return ref;
}
