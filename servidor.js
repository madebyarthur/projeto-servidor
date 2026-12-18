const http = require("node:http");
const fs = require("node:fs");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
  const conteudo = fs.readFileSync(__dirname + "/" + arquivo);
  resposta.writeHead(status, { "Content-Type": tipo });
  resposta.end(conteudo);
}

function carregarLeitores() {
  const texto = fs.readFileSync(__dirname + "/dados/leitores.json", "utf-8");
  return JSON.parse(texto);
}

function buscarLeitor(codigo) {
  const leitores = carregarLeitores();
  for (let i = 0; i < leitores.length; i++) {
    if (leitores[i].codigo === codigo) return leitores[i];
  }
  return null;
}

function escaparHTML(valor) {
  return String(valor)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function gerarPortal(leitor) {
  const emprestimos = leitor.emprestimos;
  const ativos = emprestimos.filter(e => !e.devolvido).length;
  const pendentes = emprestimos.filter(e => !e.devolvido).length;
  let linhas = "";

  for (let i = 0; i < emprestimos.length; i++) {
    const e = emprestimos[i];
    const status = e.devolvido
      ? '<span class="ok">Devolvido</span>'
      : '<span class="alerta">Devolução pendente</span>';
    linhas += `
      <tr>
        <td>${escaparHTML(e.livro)}</td>
        <td>${escaparHTML(e.autor)}</td>
        <td>${escaparHTML(e.dataEmprestimo)}</td>
        <td>${escaparHTML(e.dataDevolucao)}</td>
        <td>${status}</td>
      </tr>`;
  }

  const conteudo = linhas
    ? `<div class="tabela"><table>
        <thead><tr><th>Livro</th><th>Autor</th><th>Data do empréstimo</th><th>Devolução prevista</th><th>Status</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table></div>`
    : '<p class="vazio">Você não possui empréstimos registrados.</p>';

  let html = fs.readFileSync(__dirname + "/paginas/portal.html", "utf-8");
  html = html.replace("{{NOME}}", () => escaparHTML(leitor.nome));
  html = html.replace("{{CODIGO}}", () => escaparHTML(leitor.codigo));
  html = html.replace("{{TOTAL}}", emprestimos.length);
  html = html.replace("{{ATIVOS}}", ativos);
  html = html.replace("{{PENDENTES}}", pendentes);
  html = html.replace("{{CONTEUDO}}", () => conteudo);
  return html;
}

function processarLogin(requisicao, resposta) {
  let dados = "";
  requisicao.setEncoding("utf8");
  requisicao.on("data", parte => { dados += parte; });
  requisicao.on("end", () => {
    try {
      const formulario = new URLSearchParams(dados);
      const codigo = formulario.get("codigo");
      const leitor = buscarLeitor(codigo);
      resposta.setHeader("Cache-Control", "no-store");
      if (!leitor) {
        enviarArquivo(resposta, "paginas/erro.html", "text/html; charset=utf-8", 401);
      } else {
        const html = gerarPortal(leitor);
        resposta.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        resposta.end(html);
      }
    } catch (erro) {
      console.error(erro.message);
      resposta.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      resposta.end("Erro interno do servidor");
    }
  });
}

const servidor = http.createServer((requisicao, resposta) => {
  if (requisicao.method === "GET") {
    if (requisicao.url === "/" || requisicao.url === "/index.html") {
      enviarArquivo(resposta, "index.html", "text/html; charset=utf-8"); return;
    }
    if (requisicao.url === "/estilo.css") {
      enviarArquivo(resposta, "estilo.css", "text/css; charset=utf-8"); return;
    }
    if (requisicao.url === "/app.js") {
      enviarArquivo(resposta, "app.js", "text/javascript; charset=utf-8"); return;
    }
  } else if (requisicao.method === "POST" && requisicao.url === "/login") {
    processarLogin(requisicao, resposta); return;
  }
  resposta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  resposta.end("Página não encontrada");
});

servidor.listen(3000, "127.0.0.1");
console.log("Servidor iniciado em http://localhost:3000");
