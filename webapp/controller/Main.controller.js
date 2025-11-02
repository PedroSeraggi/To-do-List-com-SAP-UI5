sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "sap/m/MessageToast",
  "sap/m/MessageBox",
  "sap/ui/core/format/DateFormat"
], function (Controller, JSONModel, MessageToast, MessageBox, DateFormat) {
  "use strict";

  return Controller.extend("todo.list.controller.Main", {

    STORAGE_KEY: "todoListTasksComplete",

    onInit: function () {
      const oModel = new JSONModel({
        tasks: this._loadTasks(),
        kpis: { atrasadas: 0, hoje: 0, amanha: 0 },
        priorities: [
          { key: "low", text: "Baixa", state: "Success" },
          { key: "medium", text: "Média", state: "Warning" },
          { key: "high", text: "Alta", state: "Error" },
          { key: "critical", text: "Crítica", state: "Error" }
        ]
      });
      this.getView().setModel(oModel, "taskModel");
      this._updateUI();
    },

    _loadTasks: function () {
      try {
        const data = localStorage.getItem(this.STORAGE_KEY);
        return data ? JSON.parse(data) : [];
      } catch (e) {
        MessageToast.show("Erro ao carregar tarefas!");
        return [];
      }
    },

    _saveTasks: function () {
      try {
        const tasks = this.getView().getModel("taskModel").getProperty("/tasks");
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(tasks));
      } catch (e) {
        MessageToast.show("Erro ao salvar tarefas!");
      }
    },

    _updateUI: function () {
      const oModel = this.getView().getModel("taskModel");
      const tasks = oModel.getProperty("/tasks") || [];
      
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const amanha = new Date(hoje);
      amanha.setDate(amanha.getDate() + 1);

      let kpis = { atrasadas: 0, hoje: 0, amanha: 0 };

      tasks.forEach(t => {
        if (t.completed) return;
        const due = new Date(t.dueDate);
        due.setHours(0, 0, 0, 0);
        if (due < hoje) kpis.atrasadas++;
        else if (due.getTime() === hoje.getTime()) kpis.hoje++;
        else if (due.getTime() === amanha.getTime()) kpis.amanha++;
      });

      oModel.setProperty("/kpis", kpis);
      
      const panel = this.byId("taskListPanel");
      if (panel) {
        panel.setHeaderText(`Lista de Tarefas (${tasks.length} ${tasks.length === 1 ? "tarefa" : "tarefas"})`);
      }
    },

    onAddTask: function () {
      const desc = this.byId("taskDescription");
      const prio = this.byId("taskpriority");
      const date = this.byId("taskdueDate");

      const sDesc = desc.getValue().trim();
      const sPrio = prio.getSelectedKey();
      const oDate = date.getDateValue();

      // Validações
      if (!sDesc) {
        desc.setValueState("Error");
        return MessageToast.show("Insira uma descrição!");
      }
      if (sDesc.length > 200) {
        desc.setValueState("Error");
        return MessageToast.show("Máximo 200 caracteres!");
      }
      if (!sPrio) {
        prio.setValueState("Error");
        return MessageToast.show("Selecione uma priority!");
      }
      if (!oDate) {
        date.setValueState("Error");
        return MessageToast.show("Selecione uma data!");
      }

      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const selected = new Date(oDate);
      selected.setHours(0, 0, 0, 0);

      if (selected < hoje) {
        date.setValueState("Error");
        return MessageToast.show("Data deve ser hoje ou posterior!");
      }

      // Limpa erros
      desc.setValueState("None");
      prio.setValueState("None");
      date.setValueState("None");

      // Adiciona tarefa
      const oModel = this.getView().getModel("taskModel");
      const tasks = oModel.getProperty("/tasks") || [];
      const prioMap = { low: "Baixa", medium: "Média", high: "Alta", critical: "Crítica" };
      const fmt = DateFormat.getDateInstance({ pattern: "dd/MM/yyyy" });

      tasks.push({
        id: Date.now().toString(),
        description: sDesc,
        priority: sPrio,
        priorityText: prioMap[sPrio],
        dueDate: oDate.toISOString(),
        dueDateFormatted: fmt.format(oDate),
        completed: false,
        createdAt: new Date().toISOString()
      });

      oModel.setProperty("/tasks", tasks);
      this._saveTasks();
      this._updateUI();

      // Limpa formulário
      desc.setValue("");
      prio.setSelectedKey("");
      date.setValue("");

      MessageToast.show("Tarefa adicionada!");
    },

    onDescriptionSubmit: function () {
      this.onAddTask();
    },

    onCompleteTask: function (oEvent) {
      const src = oEvent.getSource();
      const ctx = src.getBindingContext("taskModel");
      const path = ctx.getPath();
      const model = this.getView().getModel("taskModel");
      
      const completed = src.getMetadata().getName() === "sap.m.CheckBox" 
        ? oEvent.getParameter("selected") 
        : !model.getProperty(path + "/completed");
      
      model.setProperty(path + "/completed", completed);
      
      setTimeout(() => {
        const table = this.byId("taskTable");
        if (!table) return;
        
        table.getItems().forEach(item => {
          const itemCtx = item.getBindingContext("taskModel");
          if (!itemCtx) return;
          
          const isCompleted = model.getProperty(itemCtx.getPath() + "/completed");
          const cells = item.getCells();
          if (!cells || !cells[0]) return;
          
          const content = cells[0].getItems ? cells[0].getItems() : [];
          content.forEach(ctrl => {
            if (ctrl.getMetadata().getName() === "sap.m.Text") {
              const dom = ctrl.getDomRef();
              if (dom) {
                dom.style.textDecoration = isCompleted ? "line-through" : "none";
                dom.style.opacity = isCompleted ? "0.6" : "1";
                dom.style.color = isCompleted ? "#6a6d70" : "";
              }
            }
          });
        });
      }, 100);

      this._saveTasks();
      this._updateUI();
      MessageToast.show(completed ? "Tarefa concluída!" : "Tarefa reaberta");
    },

    onDeleteTask: function (oEvent) {
      const ctx = oEvent.getSource().getBindingContext("taskModel");
      const model = this.getView().getModel("taskModel");
      const desc = model.getProperty(ctx.getPath() + "/description");

      MessageBox.confirm(`Excluir tarefa:\n"${desc}"?`, {
        title: "Confirmar Exclusão",
        actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
        emphasizedAction: MessageBox.Action.DELETE,
        onClose: (action) => {
          if (action === MessageBox.Action.DELETE) {
            const tasks = model.getProperty("/tasks");
            tasks.splice(parseInt(ctx.getPath().split("/").pop()), 1);
            model.setProperty("/tasks", tasks);
            this._saveTasks();
            this._updateUI();
            MessageToast.show("Tarefa excluída!");
          }
        }
      });
    },

    onDeleteCompleted: function () {
      const model = this.getView().getModel("taskModel");
      const tasks = model.getProperty("/tasks") || [];
      const count = tasks.filter(t => t.completed).length;

      if (!count) return MessageToast.show("Nenhuma tarefa concluída!");

      MessageBox.confirm(`Excluir ${count} tarefa(s) concluída(s)?`, {
        title: "Confirmar Exclusão em Massa",
        actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
        emphasizedAction: MessageBox.Action.DELETE,
        onClose: (action) => {
          if (action === MessageBox.Action.DELETE) {
            model.setProperty("/tasks", tasks.filter(t => !t.completed));
            this._saveTasks();
            this._updateUI();
            MessageToast.show(`${count} tarefa(s) excluída(s)!`);
          }
        }
      });
    },

    formatDate: function (date) {
      if (!date) return "";
      try {
        return DateFormat.getDateInstance({ pattern: "dd/MM/yyyy" }).format(new Date(date));
      } catch (e) {
        return "";
      }
    },

    formatpriorityText: function (prio) {
      const map = { low: "Baixa", medium: "Média", high: "Alta", critical: "Crítica" };
      return map[prio] || "";
    },

    isatrasadas: function (date, completed) {
      if (completed || !date) return false;
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const due = new Date(date);
      due.setHours(0, 0, 0, 0);
      return due < hoje;
    },

    formatDescriptionHTML: function (desc, completed) {
      if (!desc) return "";
      const style = completed ? "text-decoration: line-through; opacity: 0.6; color: #6a6d70;" : "";
      return `<span style='${style}'>${desc}</span>`;
    }

  });
});
