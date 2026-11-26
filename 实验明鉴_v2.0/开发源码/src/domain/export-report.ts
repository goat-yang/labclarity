import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
export async function exportReport(title: string, text: string) {
  const doc = new Document({
    creator: "实验明鉴 LabClarity",
    title,
    description: "本地规则自检与机制演示报告",
    styles: {
      default: {
        document: {
          run: { font: "Microsoft YaHei", size: 22 },
          paragraph: { spacing: { after: 150, line: 320 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1100, bottom: 1100, left: 1200, right: 1200 },
          },
        },
        children: [
          new Paragraph({ text: title, heading: HeadingLevel.TITLE }),
          new Paragraph({
            children: [
              new TextRun({
                text: new Date().toLocaleString("zh-CN", {
                  timeZone: "Asia/Shanghai",
                }),
                color: "737386",
                size: 19,
              }),
            ],
          }),
          ...text.split("\n").map((line) => new Paragraph({ text: line })),
          new Paragraph({
            children: [
              new TextRun({
                text: "报告来源以正文为准。设计自检依据用户确认信息执行有限规则；机制图谱使用预设剧本。均不构成已核验的科研结论或统计功效证明。",
                color: "737386",
                size: 18,
              }),
            ],
          }),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = title + ".docx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
