sap.ui.define([
  "sap/ui/core/UIComponent"
], function (UIComponent) {
  "use strict";

  return UIComponent.extend("todo.list.Component", {
    metadata: {
      manifest: "json"
    },

    init: function () {
      console.log("Componente iniciadoo");
      UIComponent.prototype.init.apply(this, arguments);
    }
  });
});
