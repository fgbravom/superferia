// jsdom no implementa showModal/close de <dialog>: se simulan con el atributo `open` para poder probar Dialogo.
const proto = HTMLDialogElement.prototype
if (typeof proto.showModal !== 'function') {
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
}
if (typeof proto.close !== 'function') {
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
}
