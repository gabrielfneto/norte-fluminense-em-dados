
(function () {
  "use strict";

  function normalizar(valor) {
    return String(valor ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function inicializarCatalogo(catalogo) {

    if (catalogo.dataset.nfdInicializado === "true") {
      return;
    }

    const itens = Array.from(
      catalogo.querySelectorAll("[data-nfd-item]")
    );

    const filtros = Array.from(
      catalogo.querySelectorAll("[data-nfd-filtro]")
    );

    const pesquisa = catalogo.querySelector(
      "[data-nfd-pesquisa]"
    );

    const contador = catalogo.querySelector(
      "[data-nfd-contador]"
    );

    const mensagem = catalogo.querySelector(
      "[data-nfd-sem-resultados]"
    );

    const limpar = catalogo.querySelector(
      "[data-nfd-limpar]"
    );

    const controles = catalogo.querySelector(
      "[data-nfd-controles]"
    );

    if (itens.length === 0) {
      if (controles) controles.hidden = true;
      return;
    }

    catalogo.dataset.nfdInicializado = "true";

    if (controles) controles.hidden = false;

    function atualizar() {

      const termos = normalizar(
        pesquisa ? pesquisa.value : ""
      ).split(/\s+/).filter(Boolean);

      let quantidade = 0;

      itens.forEach(function (item) {

        const correspondeFiltros = filtros.every(
          function (filtro) {

            const campo = filtro.dataset.nfdFiltro;

            const valores = Array.from(
              filtro.selectedOptions
            )
              .map(opcao => normalizar(opcao.value))
              .filter(Boolean);

            if (valores.length === 0) return true;

            const valorItem = normalizar(
              item.getAttribute("data-nfd-" + campo)
            );

            return valores.includes(valorItem);

          }
        );

        const texto = normalizar(
          item.getAttribute("data-nfd-texto") ??
          item.textContent
        );

        const correspondePesquisa = termos.every(
          termo => texto.includes(termo)
        );

        const visivel =
          correspondeFiltros && correspondePesquisa;

        item.hidden = !visivel;

        if (visivel) quantidade += 1;

      });

      if (contador) {
        contador.textContent =
          quantidade + " de " + itens.length +
          " resultados";
      }

      if (mensagem) {
        mensagem.hidden = quantidade !== 0;
      }

    }

    filtros.forEach(function (filtro) {
      filtro.addEventListener("change", atualizar);
    });

    if (pesquisa) {
      pesquisa.addEventListener("input", atualizar);
    }

    if (limpar) {

      limpar.addEventListener("click", function () {

        filtros.forEach(function (filtro) {

          if (filtro.multiple) {

            Array.from(filtro.options).forEach(
              opcao => opcao.selected = false
            );

          } else {

            filtro.value = "";

          }

        });

        if (pesquisa) pesquisa.value = "";

        atualizar();

      });

    }

    atualizar();

  }


  function prepararCatalogos() {

    const configuracoes = [

      {
        grade: ".nfd-grade-indicadores",
        item: ".nfd-cartao-indicador",
        filtros: [
          {
            campo: "bloco",
            rotulo: "Bloco temático",
            seletor: ".nfd-indicador-bloco"
          },
          {
            campo: "municipio",
            rotulo: "Município",
            seletor: ".nfd-indicador-municipio"
          },
          {
            campo: "periodo",
            rotulo: "Período",
            seletor: ".nfd-indicador-periodo"
          },
          {
            campo: "escala",
            rotulo: "Escala territorial",
            seletor: ".nfd-indicador-escala"
          }
        ]
      },
      {
        grade: ".nfd-grade-boletins",
        item: ".nfd-cartao-boletim",
        filtros: [
          {
            campo: "bloco",
            rotulo: "Bloco temático",
            seletor: ".nfd-cartao-boletim-bloco"
          },
          {
            campo: "serie",
            rotulo: "Série temática",
            seletor: ".nfd-cartao-boletim-serie"
          }
        ]
      },
      {
        grade: ".nfd-grade-materiais",
        item: ".nfd-cartao-material",
        filtros: [
          {
            campo: "tipo",
            rotulo: "Tipo de material",
            seletor: ".nfd-cartao-material-tipo"
          },
          {
            campo: "formato",
            rotulo: "Formato",
            seletor: ".nfd-cartao-material-formato"
          }
        ]
      }
    ];

    function criar(tag, atributos, texto) {

      const elemento = document.createElement(tag);

      Object.entries(atributos || {}).forEach(
        ([chave, valor]) => {
          elemento.setAttribute(chave, valor);
        }
      );

      if (texto !== undefined) {
        elemento.textContent = texto;
      }

      return elemento;

    }

    configuracoes.forEach(function (config) {

      document.querySelectorAll(
        config.grade
      ).forEach(function (grade) {

        if (grade.closest("[data-nfd-catalogo]")) {
          return;
        }

        if (grade.closest(".nfd-publicacoes-recentes")) {
          return;
        }

        const itens = Array.from(
          grade.querySelectorAll(config.item)
        );

        if (itens.length === 0) return;

        const catalogo = criar("div", {
          "class": "nfd-catalogo-interativo",
          "data-nfd-catalogo": ""
        });

        const controles = criar("div", {
          "class": "nfd-controles-catalogo",
          "data-nfd-controles": "",
          "hidden": ""
        });

        const campos = criar("div", {
          "class": "nfd-campos-filtros"
        });

        const rotuloPesquisa = criar(
          "label",
          {"class": "nfd-campo-filtro"},
          "Pesquisar"
        );

        const pesquisa = criar("input", {
          "type": "search",
          "data-nfd-pesquisa": "",
          "placeholder": "Digite uma palavra-chave"
        });

        rotuloPesquisa.appendChild(pesquisa);
        campos.appendChild(rotuloPesquisa);

        itens.forEach(function (item) {
          item.setAttribute("data-nfd-item", "");
        });

        config.filtros.forEach(function (filtro) {

          const valores = new Set();

          itens.forEach(function (item) {

            const elemento = item.querySelector(
              filtro.seletor
            );

            const valor = elemento
              ? elemento.textContent.trim()
              : "";

            item.setAttribute(
              "data-nfd-" + filtro.campo,
              valor
            );

            if (valor) valores.add(valor);

          });

          if (valores.size === 0) return;

          const rotulo = criar(
            "label",
            {"class": "nfd-campo-filtro"},
            filtro.rotulo
          );

          const select = criar("select", {
            "data-nfd-filtro": filtro.campo
          });

          select.appendChild(
            criar("option", {value: ""}, "Todos")
          );

          Array.from(valores)
            .sort((a, b) => a.localeCompare(b, "pt-BR"))
            .forEach(function (valor) {

              select.appendChild(
                criar("option", {value: valor}, valor)
              );

            });

          rotulo.appendChild(select);
          campos.appendChild(rotulo);

        });

        const acoes = criar("div", {
          "class": "nfd-acoes-filtros"
        });

        const contador = criar("span", {
          "data-nfd-contador": "",
          "role": "status",
          "aria-live": "polite"
        });

        const limpar = criar("button", {
          "type": "button",
          "data-nfd-limpar": ""
        }, "Limpar filtros");

        const mensagem = criar("p", {
          "class": "nfd-sem-resultados",
          "data-nfd-sem-resultados": "",
          "hidden": ""
        }, "Nenhum conteúdo encontrado.");

        acoes.appendChild(contador);
        acoes.appendChild(limpar);

        controles.appendChild(campos);
        controles.appendChild(acoes);

        grade.parentNode.insertBefore(
          catalogo,
          grade
        );

        catalogo.appendChild(controles);
        catalogo.appendChild(grade);
        catalogo.appendChild(mensagem);

      });

    });

  }

  function inicializar() {

    prepararCatalogos();

    document.querySelectorAll(
      "[data-nfd-catalogo]"
    ).forEach(inicializarCatalogo);

  }

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      inicializar
    );

  } else {

    inicializar();

  }

})();
