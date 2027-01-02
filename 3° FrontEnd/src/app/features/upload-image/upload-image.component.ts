import {Component, Input, OnInit} from '@angular/core';
import {Usuario} from "../../shared/model/usuario";
import {MensagemService} from "../../shared/service/mensagem.service";
import {UsuarioService} from "../../shared/service/usuario.service";

@Component({
  selector: 'app-upload-image',
  templateUrl: './upload-image.component.html',
  styleUrls: ['./upload-image.component.scss']
})
export class UploadImageComponent implements OnInit {
  selectedFile!: any;
  url!: any;
  @Input() usuario!: Usuario;

  constructor(private usuarioService: UsuarioService, private mensagem: MensagemService) { }

  ngOnInit(): void {}

  ngOnChanges(): void{
    if(this.usuario != undefined){
      this.url = this.usuario.img;
    }
  }

  onFileSelected(event: any){
    this.selectedFile = event.target.files[0];
    const reader = new FileReader();
    try {
      reader.readAsDataURL(this.selectedFile);
      reader.onload = (_event) => {
        const previous = this.usuario.img;
        this.url = reader.result;
        this.usuario.img = this.url;
        this.usuarioService.pesquisarPorId(this.usuario.idusuario!).subscribe(
          {
            next: result => {
              const match = this.url.match(/data:image\/([^;]+)/);
              const imgData = `${result.idusuario}.${match[1]};${this.url}`;
              result.img = imgData
              this.usuarioService.atualizar(result).subscribe({
                error: _ => this.failed(previous)
              })
            },
            error: _ => this.failed(previous)
          }
        )
      }
    }
    catch (e){
    }
  }

  private failed(previous: any): void {
    // Without an account the photo only exists here.
    if (this.usuario.idusuario) {
      this.url = previous;
      this.usuario.img = previous;
      this.mensagem.error('Não foi possível salvar a foto.');
    }
  }
}
